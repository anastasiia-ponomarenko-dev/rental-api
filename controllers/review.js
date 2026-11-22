const Rental = require('../models/rental')
const User = require('../models/user')
const Booking = require('../models/booking')
const Review = require('../models/review')

const normalizeErrors = require('../helpers/mongoose')
const moment = require('moment')

exports.createReview = async function (req, res) {
  try {
    const { bookingId } = req.query
    const { rating, text } = req.body
    const userId = res.locals.user?.userId

    if (!userId) {
      return res.status(401).json({
        errors: [
          {
            title: 'Unauthorized',
            detail: 'You must be logged in to leave a review.',
          },
        ],
      })
    }

    if (!Number.isInteger(rating) || rating < 1 || rating > 5 || typeof text !== 'string' || !text.trim()) {
      return res.status(422).json({
        errors: [
          {
            title: 'Invalid Review',
            detail: 'Rating must be between 1 and 5, and review text is required.',
          },
        ],
      })
    }

    const foundBooking = await Booking.findById(bookingId).populate('rental').exec()

    if (!foundBooking) {
      return res.status(404).json({
        errors: [
          {
            title: 'Booking Unavailable',
            detail: 'Booking not found.',
          },
        ],
      })
    }

    // Only the person who made the booking can leave a review.
    if (String(foundBooking.user) !== String(userId)) {
      return res.status(403).json({
        errors: [
          {
            title: 'Forbidden',
            detail: 'You can review only your own bookings.',
          },
        ],
      })
    }

    // The booking must be paid and approved by the rental owner.
    if (foundBooking.paymentStatus !== 'paid') {
      return res.status(422).json({
        errors: [
          {
            title: 'Invalid Booking',
            detail: 'Only confirmed and paid bookings can be reviewed.',
          },
        ],
      })
    }

    const rental = foundBooking.rental

    if (!rental || rental.deletedAt) {
      return res.status(404).json({
        errors: [
          {
            title: 'Rental Unavailable',
            detail: 'This rental is no longer available.',
          },
        ],
      })
    }

    if (String(rental.user) === String(userId)) {
      return res.status(403).json({
        errors: [
          {
            title: 'Forbidden',
            detail: 'You cannot review your own rental.',
          },
        ],
      })
    }

    // Reviews are allowed only after checkout.
    if (!moment().isSameOrAfter(moment(foundBooking.endAt), 'day')) {
      return res.status(422).json({
        errors: [
          {
            title: 'Invalid Booking',
            detail: 'You can leave a review only after checkout.',
          },
        ],
      })
    }

    if (foundBooking.review) {
      return res.status(409).json({
        errors: [
          {
            title: 'Review Exists',
            detail: 'You have already reviewed this booking.',
          },
        ],
      })
    }

    const review = await Review.create({
      rating,
      text: text.trim(),
      user: userId,
      rental: rental._id,
    })

    foundBooking.review = review._id
    await foundBooking.save()

    await Promise.all([
      User.updateOne({ _id: userId }, { $addToSet: { reviews: review._id } }),
      Rental.updateOne({ _id: rental._id }, { $addToSet: { reviews: review._id } }),
    ])

    return res.status(201).json({
      created: true,
      review,
    })
  } catch (error) {
    return res.status(422).send({
      errors: normalizeErrors(error.errors || {}),
    })
  }
}
