const express = require('express')
const router = express.Router()
const User = require('../controllers/user')
const uploadImage = require('../helpers/uploadImage')

router.patch('/avatar', User.authMiddleware, uploadImage, User.uploadAvatar)

router.patch('/user-info', User.authMiddleware, User.updateProfile)

router.patch('/user-info/password', User.authMiddleware, User.changePassword)

router.get('/user-info/stats', User.authMiddleware, User.getProfileStats)

router.get('/:id', User.getUser)

router.post('/auth', User.auth)

router.post('/register', User.register)

module.exports = router
