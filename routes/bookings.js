const express = require('express')
const router = express.Router()
const UserCtrl = require('../controllers/user')
const BookingCtrl = require('../controllers/booking')

router.post('/:id/payment-intent', UserCtrl.authMiddleware, BookingCtrl.createPaymentIntent)

router.post('', UserCtrl.authMiddleware, BookingCtrl.createBooking)

router.get('/manage', UserCtrl.authMiddleware, BookingCtrl.getBookings)

router.get('/owner', UserCtrl.authMiddleware, BookingCtrl.getOwnerBookings)

router.get('/:id', UserCtrl.authMiddleware, BookingCtrl.getBookingById)

router.patch('/:id/confirm', UserCtrl.authMiddleware, BookingCtrl.confirmBooking)

router.patch('/:id/decline', UserCtrl.authMiddleware, BookingCtrl.declineBooking)

module.exports = router
