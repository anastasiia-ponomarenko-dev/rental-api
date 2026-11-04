const Rental = require('./models/rental')
const User = require('./models/user')
const Booking = require('./models/booking')
const FakeDbData = require('./data.json')

class FakeDB {
  constructor() {
    this.rentals = FakeDbData.rentals
    this.users = FakeDbData.users
  }
  async cleanDb() {
    await User.deleteMany({})
    await Rental.deleteMany({})
    await Booking.deleteMany({})
  }

  async pushDataToDb() {
    const user = new User(this.users[0])
    const user2 = new User(this.users[1])
    await user.save()
    await user2.save()

    const rentals = this.rentals.map((rental) => ({
      ...rental,
      user: user._id,
    }))

    const savedRentals = await Rental.insertMany(rentals)

    user.rentals.push(...savedRentals.map((rental) => rental._id))

    await user.save()
    await user2.save()
  }

  async seedDb() {
    await this.cleanDb()
    await this.pushDataToDb()
  }
}

module.exports = FakeDB
