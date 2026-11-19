const User = require('../models/user')
const Rental = require('../models/rental')
const Booking = require('../models/booking')
const express = require('express')
const router = express.Router()
const { normalizeErrors } = require('../helpers/mongoose')
const jwt = require('jsonwebtoken')
const config = require('../config/dev')

exports.getUser = async function (req, res) {
  try {
    const requiredUserId = req.params.id
    const currentUserId = res.locals.user?.userId

    const isOwner = String(requiredUserId) === String(currentUserId)

    const foundUser = await User.findById(requiredUserId).select(isOwner ? '-password -stripeAccountId' : '-password  -stripeAccountId')

    if (!foundUser) {
      return res.status(404).json({
        errors: [
          {
            title: 'User Error',
            detail: 'User not found.',
          },
        ],
      })
    }

    return res.json(foundUser)
  } catch (error) {
    console.error('Get user error:', error)

    return res.status(500).json({
      errors: [
        {
          title: 'User Error',
          detail: 'Failed to get user.',
        },
      ],
    })
  }
}

exports.updateProfile = async function (req, res) {
  try {
    const userId = res.locals.user.userId
    const { username, email } = req.body

    const name = typeof username === 'string' ? username.trim() : ''
    const mail = typeof email === 'string' ? email.trim().toLowerCase() : ''

    if (!name || !mail) {
      return res.status(422).json({
        errors: [
          {
            title: 'Validation Error',
            detail: 'Username and email are required.',
          },
        ],
      })
    }

    const existingUser = await User.findOne({
      email: mail,
      _id: { $ne: userId },
    })

    if (existingUser) {
      return res.status(409).json({
        errors: [
          {
            title: 'Email Error',
            detail: 'Email is already in use.',
          },
        ],
      })
    }

    const user = await User.findByIdAndUpdate(
      userId,
      { $set: { username: name, email: mail } },
      { returnDocument: 'after', runValidators: true },
    ).select('_id username email avatar')

    if (!user) {
      return res.status(404).json({
        errors: [
          {
            title: 'User Error',
            detail: 'User not found.',
          },
        ],
      })
    }

    return res.json(user)
  } catch (error) {
    console.error('Update profile error:', error)

    return res.status(500).json({
      errors: [
        {
          title: 'Profile Error',
          detail: 'Failed to update profile.',
        },
      ],
    })
  }
}

exports.changePassword = async function (req, res) {
  try {
    const user = await User.findById(res.locals.user.userId)
    const { currentPassword, newPassword, confirmPassword } = req.body

    if (!user) {
      return res.status(404).json({
        errors: [{ title: 'User Error', detail: 'User not found.' }],
      })
    }

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(422).json({
        errors: [{ title: 'Validation Error', detail: 'All password fields are required.' }],
      })
    }

    if (!user.isSamePassword(currentPassword)) {
      return res.status(401).json({
        errors: [{ title: 'Password Error', detail: 'Current password is incorrect.' }],
      })
    }

    if (newPassword.length < 8) {
      return res.status(422).json({
        errors: [{ title: 'Password Error', detail: 'New password must contain at least 8 characters.' }],
      })
    }

    if (newPassword !== confirmPassword) {
      return res.status(422).json({
        errors: [{ title: 'Password Error', detail: 'Passwords do not match.' }],
      })
    }

    if (user.isSamePassword(newPassword)) {
      return res.status(422).json({
        errors: [{ title: 'Password Error', detail: 'New password must be different from current password.' }],
      })
    }

    user.password = newPassword

    await user.save()

    return res.json({
      message: 'Password changed successfully.',
    })
  } catch (error) {
    console.error('Change password error:', error)

    return res.status(500).json({
      errors: [{ title: 'Password Error', detail: 'Failed to change password.' }],
    })
  }
}

exports.getProfileStats = async function (req, res) {
  try {
    const userId = res.locals.user.userId

    const rentalIds = await Rental.find({ user: userId }).distinct('_id')

    const [rentalsCount, bookingsCount, rentalBookingsCount] = await Promise.all([
      Rental.countDocuments({ user: userId }),
      Booking.countDocuments({ user: userId }),
      Booking.countDocuments({
        rental: { $in: rentalIds },
      }),
    ])

    return res.json({
      rentalsCount,
      bookingsCount,
      rentalBookingsCount,
    })
  } catch {
    return res.status(500).json({
      errors: [
        {
          title: 'Profile Error',
          detail: 'Failed to load profile statistics.',
        },
      ],
    })
  }
}

exports.uploadAvatar = async function (req, res) {
  try {
    if (!req.file) {
      return res.status(422).json({
        errors: [
          {
            title: 'Avatar Error',
            detail: 'Please select an image.',
          },
        ],
      })
    }

    const user = await User.findByIdAndUpdate(
      res.locals.user.userId,
      {
        $set: {
          avatar: `/uploads/${req.file.filename}`,
        },
      },
      { returnDocument: 'after' },
    ).select('username avatar')

    if (!user) {
      return res.status(404).json({
        errors: [
          {
            title: 'User Error',
            detail: 'User not found.',
          },
        ],
      })
    }

    return res.json(user)
  } catch (error) {
    console.error('Upload avatar error:', error)

    return res.status(500).json({
      errors: [
        {
          title: 'Avatar Error',
          detail: 'Failed to upload avatar.',
        },
      ],
    })
  }
}
exports.auth = router.post('/auth', async function (req, res) {
  const { email, password } = req.body
  if (!password || !email) {
    return res.status(422).send({ errors: [{ title: 'Data missing', detail: 'Provide email, username and password!' }] })
  }
  try {
    const currentUser = await User.findOne({ email })
    if (!currentUser) {
      return res.status(422).send({ errors: [{ title: 'Invalid User', detail: 'User does not exist!' }] })
    }
    if (currentUser.isSamePassword(password)) {
      const token = jwt.sign(
        {
          userId: currentUser._id,
          username: currentUser.username,
        },
        config.SECRET,
        { expiresIn: '1h' },
      )
      return res.json(token)
    }
    if (!currentUser.isSamePassword(password)) {
      return res.status(401).send({
        errors: [
          {
            title: 'Invalid password',
            detail: 'Password is incorrect!',
          },
        ],
      })
    }
  } catch (error) {
    return res.status(422).send({
      errors: normalizeErrors(error.errors),
    })
  }
})

exports.register = router.post('/register', async function (req, res) {
  const { username, email, password, passwordConfirmation } = req.body
  if (!password || !email || !username) {
    return res.status(422).send({ errors: [{ title: 'Data missing', detail: 'Provide email, username and password!' }] })
  }
  if (password !== passwordConfirmation) {
    return res.status(422).send({ errors: [{ title: 'Password problem', detail: 'Password is not the same as conformition password!' }] })
  }
  try {
    const existingUser = await User.findOne({ email })

    if (existingUser) {
      return res.status(422).send({ errors: [{ title: 'Invalid email', detail: 'We have user with the same email!' }] })
    }
    const user = new User({ username, email, password })

    await user.save()
    return res.json({
      registrated: true,
    })
  } catch (error) {
    return res.status(422).send({
      errors: normalizeErrors(error.errors),
    })
  }
})
exports.authMiddleware = async function (req, res, next) {
  const token = req.headers.authorization
  if (token) {
    const tokenData = parseToken(token)
    try {
      const foundUser = await User.findById(tokenData.userId).populate('rentals').populate('bookings')

      if (foundUser) {
        res.locals.user = tokenData
        next()
      } else {
        return res.status(401).send({ errors: [{ title: 'Not authorized', detail: 'You need to login to get access!' }] })
      }
    } catch (error) {
      return res.status(422).send({ errors: normalizeErrors(error.errors) })
    }
  }
  if (!token) {
    return res.status(401).send({
      errors: [
        {
          title: 'Unauthorized',
          detail: 'You must be logged in to make a booking!',
        },
      ],
    })
  }
}
function parseToken(token) {
  return jwt.verify(token.split(' ')[1], config.SECRET)
}
