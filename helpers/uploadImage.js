const multer = require('multer')
const path = require('path')

const storage = multer.diskStorage({
  destination: 'uploads/',
  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname)

    cb(null, `${Date.now()}${extension}`)
  },
})

const allowedTypes = ['image/jpeg', 'image/png', 'image/webp']

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    if (!allowedTypes.includes(file.mimetype)) {
      return cb(new Error('Only JPG, PNG and WebP images are allowed.'))
    }

    cb(null, true)
  },
})

const uploadImage = (req, res, next) => {
  upload.single('image')(req, res, (error) => {
    if (error instanceof multer.MulterError) {
      return res.status(422).json({
        errors: [
          {
            title: 'Image Upload Error!',
            detail: error.code === 'LIMIT_FILE_SIZE' ? 'Image size must not exceed 5 MB.' : error.message,
          },
        ],
      })
    }

    if (error) {
      return res.status(422).json({
        errors: [
          {
            title: 'Invalid Image!',
            detail: error.message,
          },
        ],
      })
    }

    next()
  })
}

module.exports = uploadImage
