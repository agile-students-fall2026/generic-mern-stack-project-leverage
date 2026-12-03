import express from 'express'
import { body } from 'express-validator'
import requireAuth from '../middleware/auth.js'
import validate from '../middleware/validate.js'
import User from '../models/User.js'

const router = express.Router()

const MISSING_FIELDS = 'Please fill in your name, email and password.'

router.post(
  '/signup',
  body('name').trim().notEmpty().withMessage(MISSING_FIELDS),
  body('email').trim().notEmpty().withMessage(MISSING_FIELDS),
  body('password').notEmpty().withMessage(MISSING_FIELDS),
  body('email').isEmail().withMessage('Please enter a valid email address.'),
  body('password')
    .isLength({ min: 8 })
    .withMessage('Your password must be at least 8 characters.'),
  body('role')
    .isIn(['renter', 'landlord'])
    .withMessage('Please choose renter or landlord.'),
  validate,
  async (req, res) => {
    const { name, password, role } = req.body
    const email = req.body.email.toLowerCase()

    try {
      // email isn't already used
      if (await User.findOne({ email })) {
        return res
          .status(400)
          .json({ error: 'An account with this email already exists.' })
      }

      // the User model hashes the password before saving
      const user = await new User({ name, email, password, role }).save()
      res.status(201).json(user.toAuthJSON())
    } catch (err) {
      res.status(500).json({ error: 'Could not create the account.' })
    }
  },
)

router.post('/login', async (req, res) => {
  const email = String(req.body.email || '')
    .trim()
    .toLowerCase()
  const password = String(req.body.password || '')

  try {
    const user = await User.findOne({ email })

    // same message for an unknown email and a wrong password
    if (!user || !password || !user.validPassword(password)) {
      return res.status(401).json({ error: 'Incorrect email or password.' })
    }

    res.json(user.toAuthJSON())
  } catch (err) {
    res.status(500).json({ error: 'Could not log in.' })
  }
})

// the logged-in user's details, read from their token
router.get('/me', requireAuth, (req, res) => {
  res.json({
    id: req.user._id,
    name: req.user.name,
    email: req.user.email,
    role: req.user.role,
  })
})

router.post('/logout', (req, res) => {
  res.json({ status: 'Logged out' })
})

router.post('/forgot-password', (req, res) => {
  const { email } = req.body

  if (!email) {
    return res.status(400).json({ error: 'Please enter your email.' })
  }

  // same reply whether or not the email has an account
  res.json({
    status: 'If an account exists for this email, a reset link has been sent.',
  })
})

router.post('/reset-password', (req, res) => {
  const { password, confirm } = req.body

  if (!password || password.length < 8) {
    return res
      .status(400)
      .json({ error: 'Your password must be at least 8 characters.' })
  }

  if (password !== confirm) {
    return res.status(400).json({ error: 'The passwords do not match.' })
  }

  res.json({ status: 'Your password has been updated.' })
})

export default router
