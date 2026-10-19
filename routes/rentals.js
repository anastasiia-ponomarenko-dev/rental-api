const express = require('express')
const router = express.Router()
const Rental = require('../models/rental')
const UserCtrl = require('../controllers/user')

router.get('/secret', UserCtrl.authMiddleware, function (req, res) {
  res.json({ secret: true })
})
router.get('', async function (req, res) {
  try {
    const foundRentals = await Rental.find({}).select('-bookings')

    res.json(foundRentals)
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message,
    })
  }
})

router.get('/:id', async function (req, res) {
  const rentalId = req.params.id
  const foundRental = await Rental.findById(rentalId).populate('user', 'username -_id').populate('bookings', 'startAt endAt -_id').exec()

  if (!foundRental) {
    return res.status(404).send({ errors: [{ title: 'Rental Error!', detail: 'could not find Rental!' }] })
  }
  return res.json(foundRental)
})

module.exports = router
