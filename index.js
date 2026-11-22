require('dotenv').config()
const express = require('express')
const mongoose = require('mongoose')

const config = require('./config/dev')
const cors = require('cors')
const userRoutes = require('./routes/users')
const bookingRoutes = require('./routes/bookings')
const rentalRoutes = require('./routes/rentals')
const reviewRoutes = require('./routes/reviews')
const BookingCtrl = require('./controllers/booking')
const path = require('path')

mongoose
  .connect(config.DB_URL)
  .then(() => {
    console.log('MongoDB connected')

    BookingCtrl.cancelExpiredBookings()

    setInterval(() => {
      BookingCtrl.cancelExpiredBookings()
    }, 60 * 1000)
  })
  .catch((error) => {
    console.error('MongoDB connection failed:', error)
    process.exit(1)
  })

const app = express()

app.post('/api/v1/bookings/webhook', express.raw({ type: 'application/json' }), BookingCtrl.handleStripeWebhook)

app.use(express.json())
app.use(express.urlencoded({ extended: true }))

app.use(cors())

app.use('/api/v1/rentals', rentalRoutes)
app.use('/api/v1/users', userRoutes)
app.use('/api/v1/bookings', bookingRoutes)
app.use('/api/v1/reviews', reviewRoutes)

app.use('/uploads', express.static(path.join(__dirname, 'uploads')))

const PORT = process.env.PORT || 3001

app.listen(PORT, function () {
  console.log('I am running')
})
