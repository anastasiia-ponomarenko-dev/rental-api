const mongoose = require('mongoose')
const Schema = mongoose.Schema

const reviewSchema = new Schema({
  rating: { type: Number, required: true, min: 1, max: 5 },
  text: { type: String, required: true, trim: true },
  createdAt: { type: Date, default: Date.now },
  user: { type: Schema.Types.ObjectId, ref: 'User' },
  rental: { type: Schema.Types.ObjectId, ref: 'Rental' },
})

module.exports = mongoose.model('Review', reviewSchema)
