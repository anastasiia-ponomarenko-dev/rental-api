const express = require('express');
const mongoose = require('mongoose');
const config = require('./config/dev');
const Rental = require('./models/rental');
const FakeDB = require('./fake-db');
const cors = require('cors');

const rentalRoutes = require('./routes/rentals');

mongoose.connect(config.DB_URL).then(()=> {
    // const fakeDB = new FakeDB();
    // fakeDB.seedDb();
});

const app = express();

app.use(cors());

app.use('/api/v1/rentals', rentalRoutes);

const PORT = process.env.PORT || 3001;

app.listen(PORT, function(){
    console.log('I am running');
});