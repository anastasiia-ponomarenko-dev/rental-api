const express = require('express')
const router = express.Router()
const Rental = require('../models/rental')
const User = require('../models/user')
const UserCtrl = require('../controllers/user')
const normalizeErrors = require('../helpers/mongoose')

router.get('/secret', UserCtrl.authMiddleware, function (req, res) {
  res.json({ secret: true })
})
router.get('/:id', async function (req, res) {
  const rentalId = req.params.id
  const foundRental = await Rental.findById(rentalId)
    .populate('user', 'username -_id')
    .populate('bookings', 'startAt endAt user -_id')
    .exec()

  if (!foundRental) {
    return res.status(404).send({ errors: [{ title: 'Rental Error!', detail: 'could not find Rental!' }] })
  }
  return res.json(foundRental)
})
router.post('', UserCtrl.authMiddleware, async function name(req, res) {
  const { title, city, street, category, image, bedrooms, shared, description, dailyRate } = req.body
  const user = res.locals.user
  const rental = new Rental({ title, city, street, category, image, bedrooms, shared, description, dailyRate, user: user.userId })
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
