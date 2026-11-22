const Booking = require('../models/booking')
const Stripe = require('stripe')
const Rental = require('../models/rental')
const User = require('../models/user')
const normalizeErrors = require('../helpers/mongoose')
const moment = require('moment')

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)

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
    return res.status(422).send({
      errors: normalizeErrors(error.errors || {}),
    })
  }
}
exports.getOwnerBookings = async function (req, res) {
  try {
    const userId = res.locals.user.userId

    const rentals = await Rental.find({ user: userId }).select('_id')
    const rentalIds = rentals.map((rental) => rental._id)

    const bookings = await Booking.find({
      rental: { $in: rentalIds },
    })
      .populate('rental', 'title city image')
      .populate('user', 'username email')
      .sort({ createdAt: -1 })
      .exec()

    return res.json(bookings)
  } catch {
    return res.status(500).json({
      errors: [
        {
          title: 'Booking Error',
          detail: 'Failed to get owner bookings.',
        },
      ],
    })
  }
}
exports.getBookingById = async function (req, res) {
  try {
    const booking = await Booking.findOne({
      _id: req.params.id,
      user: res.locals.user.userId,
    })

    if (!booking) {
      return res.status(409).json({
        errors: [
          {
            title: 'Booking Error',
            detail: 'Cannot find booking!.',
          },
        ],
      })
    }

    return res.json({
      _id: booking._id,
      paymentStatus: booking.paymentStatus,
    })
  } catch {
    return res.status(500).json({
      errors: [
        {
          title: 'Booking Error',
          detail: 'Failed to get booking.',
        },
      ],
    })
  }
}
exports.createPaymentIntent = async function (req, res) {
  try {
    const userId = res.locals.user.userId

    const booking = await Booking.findById(req.params.id)

    if (!booking) {
      return res.status(422).send({
        errors: [
          {
            title: 'Invalid Booking!',
            detail: 'Booking not found!',
          },
        ],
      })
    }

    if (String(booking.user) !== String(userId)) {
      return res.status(403).send({
        errors: [
          {
            title: 'Wrong user!',
            detail: 'Cannot booking your own rental!',
          },
        ],
      })
    }
    if (booking.paymentExpiresAt && booking.paymentExpiresAt <= new Date()) {
      return res.status(409).send({
        errors: [
          {
            title: 'Payment failed!',
            detail: 'Payment time has expired. This booking can no longer be paid.',
          },
        ],
      })
    }

    if (booking.paymentStatus !== 'pending') {
      return res.status(409).send({
        errors: [
          {
            title: 'Wrong payment!',
            detail: 'Booking is not awaiting payment!',
          },
        ],
      })
    }

    const amount = Math.round(booking.totalPrice * 100)

    if (!Number.isSafeInteger(amount) || amount <= 0) {
      return res.status(422).send({
        errors: [
          {
            title: 'Wrong amount!',
            detail: 'Invalid booking amount!',
          },
        ],
      })
    }

    if (booking.stripePaymentIntentId) {
      const existingIntent = await stripe.paymentIntents.retrieve(booking.stripePaymentIntentId)

      if (existingIntent.status === 'succeeded') {
        const validPayment =
          existingIntent.id === booking.stripePaymentIntentId &&
          existingIntent.metadata?.bookingId === String(booking._id) &&
          existingIntent.amount === amount &&
          existingIntent.currency === 'usd' &&
          existingIntent.amount_received === amount

        if (!validPayment) {
          return res.status(409).json({
            errors: [
              {
                title: 'Payment Error',
                detail: 'Payment details do not match the booking.',
              },
            ],
          })
        }

        const totalCents = amount
        const platformFeeCents = Math.round(totalCents * 0.1)

        await Booking.updateOne(
          {
            _id: booking._id,
            paymentStatus: 'pending',
            stripePaymentIntentId: existingIntent.id,
          },
          {
            $set: {
              paymentStatus: 'awaiting_approval',
              platformFee: platformFeeCents / 100,
              ownerAmount: (totalCents - platformFeeCents) / 100,
            },
          },
        )

        return res.status(409).json({
          errors: [
            {
              title: 'Payment Already Completed',
              detail: 'Payment was successful. Your booking is awaiting owner approval. Refresh your bookings.',
            },
          ],
        })
      }

      if (
        ['requires_payment_method', 'requires_confirmation', 'requires_action'].includes(existingIntent.status) &&
        existingIntent.amount === amount &&
        existingIntent.currency === 'usd'
      ) {
        return res.json({
          clientSecret: existingIntent.client_secret,
        })
      }
      return res.status(409).send({
        errors: [
          {
            title: 'Verification error!',
            detail: 'Existing payment requires verification',
          },
        ],
      })
    }

    const paymentIntent = await stripe.paymentIntents.create(
      {
        amount,
        currency: 'usd',
        automatic_payment_methods: {
          enabled: true,
        },
        metadata: {
          bookingId: String(booking._id),
        },
      },
      {
        idempotencyKey: `booking-payment-${booking._id}`,
      },
    )

    booking.stripePaymentIntentId = paymentIntent.id
    await booking.save()

    return res.json({
      clientSecret: paymentIntent.client_secret,
    })
  } catch {
    return res.status(500).json({
      errors: [
        {
          title: 'Payment Error',
          detail: 'Failed to initialize payment.',
        },
      ],
    })
  }
}

exports.createBooking = async function (req, res) {
  const { startAt, endAt, guests, rental } = req.body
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
    const days = bookingEnd.diff(bookingStart, 'days')
    const totalPrice = days * foundRental.dailyRate

    const booking = new Booking({
      startAt,
      endAt,
      totalPrice,
      guests,
      days,
      user: user.userId,
      rental: foundRental._id,
      paymentExpiresAt: new Date(Date.now() + 30 * 60 * 1000),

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

    return res.json({ created: true, _id: booking._id })
  } catch {
    return res.status(500).json({
      errors: [
        {
          title: 'Booking Error',
          detail: 'Failed to create booking.',
        },
      ],
    })
  }
}
exports.confirmBooking = async function (req, res) {
  try {
    const booking = await Booking.findById(req.params.id).populate({
      path: 'rental',
      select: 'user',
    })

    if (!booking) {
      return res.status(404).json({
        errors: [{ title: 'Booking Error', detail: 'Booking not found.' }],
      })
    }

    if (String(booking.rental?.user) !== String(res.locals.user.userId)) {
      return res.status(403).json({
        errors: [{ title: 'Forbidden', detail: 'You are not the rental owner.' }],
      })
    }

    const updatedBooking = await Booking.findOneAndUpdate(
      {
        _id: booking._id,
        paymentStatus: 'awaiting_approval',
      },
      {
        $set: { paymentStatus: 'paid' },
      },
      { returnDocument: 'after' },
    )

    if (!updatedBooking) {
      return res.status(409).json({
        errors: [
          {
            title: 'Booking Error',
            detail: 'Booking is not awaiting approval.',
          },
        ],
      })
    }

    return res.json({
      _id: updatedBooking._id,
      paymentStatus: updatedBooking.paymentStatus,
    })
  } catch {
    return res.status(500).json({
      errors: [{ title: 'Booking Error', detail: 'Failed to confirm booking.' }],
    })
  }
}
exports.declineBooking = async function (req, res) {
  try {
    const booking = await Booking.findById(req.params.id).populate({
      path: 'rental',
      select: 'user',
    })

    if (!booking) {
      return res.status(404).json({
        errors: [{ title: 'Booking Error', detail: 'Booking not found.' }],
      })
    }

    if (String(booking.rental?.user) !== String(res.locals.user.userId)) {
      return res.status(403).json({
        errors: [{ title: 'Forbidden', detail: 'You are not the rental owner.' }],
      })
    }

    if (!booking.stripePaymentIntentId) {
      return res.status(409).json({
        errors: [{ title: 'Payment Error', detail: 'PaymentIntent not found.' }],
      })
    }

    const updatedBooking = await Booking.findOneAndUpdate(
      {
        _id: booking._id,
        paymentStatus: 'awaiting_approval',
      },
      {
        $set: { paymentStatus: 'refund_pending' },
      },
      { returnDocument: 'after' },
    )

    if (!updatedBooking) {
      return res.status(409).json({
        errors: [{ title: 'Booking Error', detail: 'Booking is not awaiting approval.' }],
      })
    }

    const refund = await stripe.refunds.create(
      {
        payment_intent: updatedBooking.stripePaymentIntentId,
        reason: 'requested_by_customer',
        metadata: {
          bookingId: String(updatedBooking._id),
        },
      },
      {
        idempotencyKey: `booking-refund-${updatedBooking._id}`,
      },
    )

    const paymentStatus = refund.status === 'succeeded' ? 'declined' : 'refund_pending'

    await Booking.updateOne(
      {
        _id: updatedBooking._id,
        paymentStatus: 'refund_pending',
      },
      {
        $set: {
          stripeRefundId: refund.id,
          paymentStatus,
        },
      },
    )

    return res.json({
      _id: updatedBooking._id,
      paymentStatus,
      refundStatus: refund.status,
    })
  } catch (error) {
    console.error('Decline booking error:', error)

    return res.status(500).json({
      errors: [
        {
          title: 'Refund Error',
          detail: 'Could not complete the refund request. Check refund status.',
        },
      ],
    })
  }
}

exports.cancelExpiredBookings = async function () {
  try {
    const expiredBookings = await Booking.find({
      paymentStatus: 'pending',
      paymentExpiresAt: { $lte: new Date() },
    })

    for (const booking of expiredBookings) {
      try {
        if (booking.stripePaymentIntentId) {
          const paymentIntent = await stripe.paymentIntents.retrieve(booking.stripePaymentIntentId)

          if (paymentIntent.status === 'succeeded') {
            const totalCents = Math.round(booking.totalPrice * 100)
            const platformFeeCents = Math.round(totalCents * 0.1)

            await Booking.updateOne(
              {
                _id: booking._id,
                paymentStatus: 'pending',
              },
              {
                $set: {
                  paymentStatus: 'awaiting_approval',
                  platformFee: platformFeeCents / 100,
                  ownerAmount: (totalCents - platformFeeCents) / 100,
                },
              },
            )

            continue
          }

          if (paymentIntent.status === 'processing') {
            continue
          }

          if (paymentIntent.status !== 'canceled') {
            await stripe.paymentIntents.cancel(paymentIntent.id)
          }
        }

        await Booking.updateOne({ _id: booking._id, paymentStatus: 'pending' }, { $set: { paymentStatus: 'cancelled' } })
      } catch (error) {
        console.error(`Failed to cancel booking ${booking._id}:`, error.message)
      }
    }
  } catch (error) {
    console.error('Failed to process expired bookings:', error)
  }
}
function isValidBooking(proposeBooking, rental) {
  if (!rental.bookings || rental.bookings.length === 0) {
    return true
  }

  const proposeStart = moment(proposeBooking.startAt).startOf('day')
  const proposeEnd = moment(proposeBooking.endAt).startOf('day')

  return rental.bookings.every(function (booking) {
    if (['cancelled', 'declined'].includes(booking.paymentStatus)) {
      return true
    }

    const actualStart = moment(booking.startAt).startOf('day')
    const actualEnd = moment(booking.endAt).startOf('day')

    return proposeEnd.isSameOrBefore(actualStart) || proposeStart.isSameOrAfter(actualEnd)
  })
}
exports.handleStripeWebhook = async function (req, res) {
  const signature = req.headers['stripe-signature']

  let event

  try {
    event = stripe.webhooks.constructEvent(req.body, signature, process.env.STRIPE_WEBHOOK_SECRET)
  } catch (error) {
    console.error('Stripe webhook signature error:', error.message)
    return res.status(400).send(`Webhook Error: ${error.message}`)
  }

  try {
    const paymentIntent = event.data.object

    if (['refund.updated', 'refund.failed'].includes(event.type)) {
      const refund = event.data.object
      const bookingId = refund.metadata?.bookingId

      if (!bookingId) {
        return res.sendStatus(200)
      }

      const booking = await Booking.findOne({
        _id: bookingId,
        stripePaymentIntentId: refund.payment_intent,
        paymentStatus: 'refund_pending',
      })

      if (!booking) {
        return res.sendStatus(200)
      }

      if (refund.status === 'succeeded') {
        await Booking.updateOne(
          {
            _id: booking._id,
            paymentStatus: 'refund_pending',
          },
          {
            $set: {
              paymentStatus: 'declined',
              stripeRefundId: refund.id,
            },
          },
        )
      }

      if (refund.status === 'failed') {
        console.error(`Refund failed for booking ${booking._id}`)
      }

      return res.sendStatus(200)
    }

    if (event.type === 'payment_intent.succeeded') {
      const booking = await Booking.findOne({
        _id: paymentIntent.metadata.bookingId,
        stripePaymentIntentId: paymentIntent.id,
        paymentStatus: 'pending',
      })

      if (booking) {
        const totalCents = Math.round(booking.totalPrice * 100)
        const platformFeeCents = Math.round(totalCents * 0.1)
        const ownerAmountCents = totalCents - platformFeeCents

        await Booking.updateOne(
          {
            _id: booking._id,
            paymentStatus: 'pending',
            stripePaymentIntentId: paymentIntent.id,
          },
          {
            $set: {
              paymentStatus: 'awaiting_approval',
              platformFee: platformFeeCents / 100,
              ownerAmount: ownerAmountCents / 100,
            },
          },
        )
      }
    }

    if (event.type === 'payment_intent.payment_failed') {
      console.warn(`Payment attempt failed for booking ${paymentIntent.metadata.bookingId}. PaymentIntent: ${paymentIntent.id}`)
    }

    return res.sendStatus(200)
  } catch (error) {
    console.error('Stripe webhook processing error:', error)
    return res.sendStatus(500)
  }
}
