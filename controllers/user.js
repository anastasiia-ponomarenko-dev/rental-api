const User = require('../models/user')
const express = require('express')
const router = express.Router()
const { normalizeErrors } = require('../helpers/mongoose')
const jwt = require('jsonwebtoken')
const config = require('../config/dev')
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
