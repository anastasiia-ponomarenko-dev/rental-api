const express = require('express')
const mongoose = require('mongoose')

const config = require('./config/dev')
// const Rental = require('./models/rental')
// const FakeDB = require('./fake-db')
const cors = require('cors')
const userRoutes = require('./routes/users')
const bookingRoutes = require('./routes/bookings')
const rentalRoutes = require('./routes/rentals')
const path = require('path')

mongoose.connect(config.DB_URL).then(() => {
  // const fakeDB = new FakeDB()
  // fakeDB.seedDb()
})

const app = express()
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

app.use(cors())

app.use('/api/v1/rentals', rentalRoutes)
app.use('/api/v1/users', userRoutes)
app.use('/api/v1/bookings', bookingRoutes)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')))

const PORT = process.env.PORT || 3001

app.listen(PORT, function () {
  console.log('I am running')
})
