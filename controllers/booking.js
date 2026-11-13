const Booking = require('../models/booking')
const Rental = require('../models/rental')
const User = require('../models/user')
const normalizeErrors = require('../helpers/mongoose')
const moment = require('moment')

exports.getBookings = async function (req, res) {
  try {
    const user = res.locals.user

    const foundBookings = await Booking.find({
      user: user.userId,
    })
      .populate('rental')
      .exec()

    return res.json(foundBookings)
  } catch (error) {
    console.error('GET BOOKINGS ERROR:', error)

    return res.status(500).json({
      error: error.message,
    })
  }
}

exports.createBooking = async function (req, res) {
  const { startAt, endAt, totalPrice, guests, days, rental } = req.body
  const user = res.locals.user

  const today = moment().startOf('day')
  const bookingStart = moment(startAt).startOf('day')
  const bookingEnd = moment(endAt).startOf('day')
  if (bookingStart.isBefore(today)) {
    return res.status(422).send({
      errors: [
        {
          title: 'Invalid Date!',
          detail: 'Start date cannot be in the past!',
        },
      ],
    })
  }
  if (!bookingEnd.isAfter(bookingStart)) {
    return res.status(422).send({
      errors: [
        {
          title: 'Invalid Date!',
          detail: 'End date must be after start date!',
        },
      ],
    })
  }
  if (!user) {
    return res.status(401).send({
      errors: [
        {
          title: 'Unauthorized',
          detail: 'You must be logged in to make a booking!',
        },
      ],
    })
  }

  try {
    const foundRental = await Rental.findById(rental).populate('bookings').populate('user').exec()

    if (!foundRental || foundRental.deletedAt) {
      return res.status(404).send({
        errors: [
          {
            title: 'Rental Unavailable!',
            detail: 'This rental does not exist or is no longer available!',
          },
        ],
      })
    }
    if (!Number.isInteger(Number(guests)) || Number(guests) < 1 || Number(guests) > foundRental.guests) {
      return res.status(422).json({
        errors: [
          {
            title: 'Invalid Guests!',
            detail: `This rental allows a maximum of ${foundRental.guests} guests.`,
          },
        ],
      })
    }

    if (foundRental.user._id.equals(user.userId)) {
      return res.status(422).send({
        errors: [
          {
            title: 'Invalid User!',
            detail: 'Cannot create booking on your Rental!',
          },
        ],
      })
    }

    const booking = new Booking({
      startAt,
      endAt,
      totalPrice,
      guests,
      days,
      user: user.userId,
      rental: foundRental._id,

      rentalSnapshot: {
        title: foundRental.title,
        city: foundRental.city,
        category: foundRental.category,
        image: foundRental.image,
      },
    })

    if (!isValidBooking(booking, foundRental)) {
      return res.status(422).send({
        errors: [
          {
            title: 'Invalid Booking!',
            detail: 'Chosen dates are already taken!',
          },
        ],
      })
    }

    await booking.save()

    foundRental.bookings.push(booking._id)
    await foundRental.save()

    await User.updateOne(
      { _id: user.userId },
      {
        $push: {
          bookings: booking._id,
        },
      },
    )

    return res.json({ created: true })
  } catch (error) {
    console.error('CREATE BOOKING ERROR:', error)

    return res.status(422).send({
      errors: normalizeErrors(error.errors || {}),
    })
  }
}

function isValidBooking(proposeBooking, rental) {
  if (!rental.bookings || rental.bookings.length === 0) {
    return true
  }

  const proposeStart = moment(proposeBooking.startAt).startOf('day')
  const proposeEnd = moment(proposeBooking.endAt).startOf('day')

  return rental.bookings.every(function (booking) {
    const actualStart = moment(booking.startAt).startOf('day')
    const actualEnd = moment(booking.endAt).startOf('day')

    return proposeEnd.isBefore(actualStart) || proposeStart.isAfter(actualEnd)
  })
}
