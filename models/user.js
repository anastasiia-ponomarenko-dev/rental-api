const mongoose = require('mongoose')
const bcrypt = require('bcrypt')

const Schema = mongoose.Schema

const userSchema = new Schema({
  username: {
    type: String,
    min: [4, 'Too short, min is 4 characters'],
    max: [32, 'Too long, max is 32 characters'],
  },

  email: {
    type: String,
    required: 'Email is required',
    lowercase: true,
    unique: true,
    min: [4, 'Too short, min is 4 characters'],
    max: [32, 'Too long, max is 32 characters'],
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/],
  },

  password: {
    type: String,
    required: 'Password is required',
    min: [4, 'Too short, min is 4 characters'],
    max: [32, 'Too long, max is 32 characters'],
  },

  rentals: [
    {
      type: Schema.Types.ObjectId,
      ref: 'Rental',
    },
  ],
  bookings: [{ type: Schema.Types.ObjectId, ref: 'Booking' }],
  reviews: [{ type: Schema.Types.ObjectId, ref: 'Review' }],
  stripeAccountId: { type: String, default: null },
  avatar: { type: String, default: null },
})
userSchema.methods.isSamePassword = function (requestedPassword) {
  return bcrypt.compareSync(requestedPassword, this.password)
}
userSchema.pre('save', async function () {
  if (!this.isModified('password')) {
    return
  }

  const salt = await bcrypt.genSalt(10)
  this.password = await bcrypt.hash(this.password, salt)
})

module.exports = mongoose.model('User', userSchema)
