const mongoose = require('mongoose')
const Schema = mongoose.Schema

const bookingSchema = new Schema({
  startAt: { type: Date, required: 'Starting Date is Required' },
  endAt: { type: Date, required: 'Ending Date is Required' },
  totalPrice: Number,
  days: Number,
  guests: Number,
  createdAt: { type: Date, default: Date.now },
  user: { type: Schema.Types.ObjectId, ref: 'User' },
  rental: { type: Schema.Types.ObjectId, ref: 'Rental' },
  paymentStatus: {
    type: String,
    enum: ['pending', 'paid', 'failed', 'awaiting_approval', 'refund_pending', 'declined', 'cancelled'],
    default: 'pending',
  },
  stripePaymentIntentId: { type: String, default: null },
  paymentExpiresAt: { type: Date, default: null },
  platformFee: { type: Number, default: 0 },
  ownerAmount: { type: Number, default: 0 },
  stripeRefundId: { type: String, default: null },
  review: { type: Schema.Types.ObjectId, ref: 'Review', default: null },
})

module.exports = mongoose.model('Booking', bookingSchema)
