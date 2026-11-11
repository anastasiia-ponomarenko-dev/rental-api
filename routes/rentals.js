const express = require('express')
const router = express.Router()
const Rental = require('../models/rental')
const User = require('../models/user')
const UserCtrl = require('../controllers/user')
const normalizeErrors = require('../helpers/mongoose')
const multer = require('multer')
const path = require('path')
const storage = multer.diskStorage({
  destination: 'uploads/',
  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname)

    cb(null, `${Date.now()}${extension}`)
  },
})

const upload = multer({ storage })

router.get('/secret', UserCtrl.authMiddleware, function (req, res) {
  res.json({ secret: true })
})
router.get('/cities', async function (req, res) {
  try {
    const search = req.query.search || ''
    const cities = await Rental.distinct('city', {
      deletedAt: null,
      city: {
        $regex: `^${search}`,
        $options: 'i',
      },
    })
    return res.json(cities)
  } catch (error) {
    return res.status(422).send({ errors: normalizeErrors(error.errors || {}) })
  }
})
router.get('/manage', UserCtrl.authMiddleware, async function (req, res) {
  try {
    const user = res.locals.user
    const foundRentals = await Rental.find({ user: user.userId }).populate('bookings').exec()
    return res.json(foundRentals)
  } catch (error) {
    return res.status(500).json({
      error: error.message,
    })
  }
})
router.get('/:id', async function (req, res) {
  const foundRental = await Rental.findOne({
    _id: req.params.id,
    deletedAt: null,
  })
    .populate('user', 'username -_id')
    .populate('bookings', 'startAt endAt user -_id')
    .exec()

  if (!foundRental) {
    return res.status(404).send({ errors: [{ title: 'Rental Error!', detail: 'Could not find Rental!' }] })
  }
  return res.json(foundRental)
})
router.delete('/:id', UserCtrl.authMiddleware, async function (req, res) {
  try {
    const foundRental = await Rental.findById(req.params.id)
      .populate({
        path: 'bookings',
        select: 'endAt',
        match: {
          endAt: { $gte: new Date() },
        },
      })
      .exec()

    if (!foundRental) {
      return res.status(404).json({
        errors: [
          {
            title: 'Rental Not Found!',
            detail: 'Rental does not exist!',
          },
        ],
      })
    }

    if (String(foundRental.user) !== String(res.locals.user.userId)) {
      return res.status(403).json({
        errors: [
          {
            title: 'Invalid User!',
            detail: "You're not rental owner!",
          },
        ],
      })
    }

    if (foundRental.deletedAt) {
      return res.status(409).json({
        errors: [
          {
            title: 'Already Deleted!',
            detail: 'This rental has already been deleted.',
          },
        ],
      })
    }

    if (foundRental.bookings.length > 0) {
      return res.status(409).json({
        errors: [
          {
            title: 'Active Bookings!',
            detail: 'You cannot delete rental with active bookings!',
          },
        ],
      })
    }

    foundRental.deletedAt = new Date()
    await foundRental.save()

    return res.json({
      status: 'deleted',
      rentalId: foundRental._id,
      deletedAt: foundRental.deletedAt,
    })
  } catch {
    return res.status(500).json({
      errors: [
        {
          title: 'Delete Error!',
          detail: 'Failed to delete rental.',
        },
      ],
    })
  }
})
router.patch('/:id/restore', UserCtrl.authMiddleware, async function (req, res) {
  try {
    const foundRental = await Rental.findById(req.params.id)

    if (!foundRental) {
      return res.status(404).json({
        errors: [
          {
            title: 'Rental Not Found!',
            detail: 'Rental does not exist!',
          },
        ],
      })
    }

    if (String(foundRental.user) !== String(res.locals.user.userId)) {
      return res.status(403).json({
        errors: [
          {
            title: 'Invalid User!',
            detail: "You're not rental owner!",
          },
        ],
      })
    }

    if (!foundRental.deletedAt) {
      return res.status(409).json({
        errors: [
          {
            title: 'Already Active!',
            detail: 'This rental is already active!',
          },
        ],
      })
    }

    foundRental.deletedAt = null
    await foundRental.save()

    return res.json({
      status: 'restored',
      rentalId: foundRental._id,
      deletedAt: foundRental.deletedAt,
    })
  } catch (error) {
    console.error('RESTORE RENTAL ERROR:', error)

    return res.status(500).json({
      errors: [
        {
          title: 'Restore Error!',
          detail: 'Failed to restore rental.',
        },
      ],
    })
  }
})
router.post('', UserCtrl.authMiddleware, upload.single('image'), async function name(req, res) {
  const { title, city, street, country, category, bedrooms, shared, description, dailyRate } = req.body
  const user = res.locals.user
  const rental = new Rental({
    title,
    city,
    street,
    category,
    country,
    bedrooms,
    shared,
    description,
    dailyRate,
    image: req.file?.filename,
    user: user.userId,
  })
  rental.user = user.userId
  try {
    const newRental = await Rental.create(rental)
    await User.updateOne(
      { _id: user.userId },
      {
        $push: {
          rentals: newRental._id,
        },
      },
    )

    return res.json(newRental)
  } catch (error) {
    return res.status(422).send({
      errors: normalizeErrors(error.errors),
    })
  }
})

router.get('', async function (req, res) {
  try {
    const city = req.query.city
    const query = {
      deletedAt: null,
      ...(city && {
        city: { $regex: `^${city}$`, $options: 'i' },
      }),
    }
    const foundRentals = await Rental.find(query).select('-bookings')
    if (city && foundRentals.length === 0) {
      return res.status(404).send({ errors: [{ title: 'No Rental Found!', detail: `There are no Rentals for city ${city}` }] })
    }
    return res.json(foundRentals)
  } catch (error) {
    return res.status(422).send({
      errors: normalizeErrors(error.errors),
    })
  }
})

module.exports = router
