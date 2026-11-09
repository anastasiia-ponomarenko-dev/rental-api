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
  const rentalId = req.params.id
  const foundRental = await Rental.findById(rentalId)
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
      .populate('user', '_id')
      .populate({
        path: 'bookings',
        select: 'endAt',
        match: {
          endAt: { $gte: new Date() },
        },
      })
      .exec()

    const rentalId = foundRental._id

    const result = await Rental.deleteOne({ _id: rentalId })

    const updateResult = await User.updateOne({ _id: res.locals.user.userId }, { $pull: { rentals: rentalId } })

    return res.json({
      status: 'deleted',
      deletedCount: result.deletedCount,
      updateUser: updateResult.updateUser,
    })
  } catch (error) {
    return res.status(500).json({
      error: error.message,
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
    const query = city ? { city: { $regex: `^${city}$`, $options: 'i' } } : {}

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
