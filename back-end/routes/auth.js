import express from 'express'
import crypto from 'crypto'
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
  body('name')
    .isLength({ max: 80 })
    .withMessage('Your name can be at most 80 characters.'),
  body('password')
    .isLength({ max: 72 })
    .withMessage('Your password can be at most 72 characters.'),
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

const LOGIN_FAILED = 'Incorrect email or password.'

router.post(
  '/login',
  body('email').trim().isEmail().withMessage(LOGIN_FAILED),
  body('password')
    .isString()
    .withMessage(LOGIN_FAILED)
    .notEmpty()
    .withMessage(LOGIN_FAILED),
  validate,
  async (req, res) => {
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
  },
)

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

const RESET_SENT =
  'If an account exists for this email, a reset link has been sent.'
const INVALID_RESET_LINK =
  'This reset link is not valid or has expired. Please request a new one.'

// how long a reset link works for
const RESET_LINK_MINUTES = 60

router.post(
  '/forgot-password',
  body('email').trim().notEmpty().withMessage('Please enter your email.'),
  validate,
  async (req, res) => {
    const email = req.body.email.toLowerCase()

    try {
      const user = await User.findOne({ email })

      // only accounts that exist get a token, but the reply is the same either way
      if (user) {
        const token = crypto.randomBytes(32).toString('hex')
        user.resetTokenHash = User.hashResetToken(token)
        user.resetTokenExpires = new Date(
          Date.now() + RESET_LINK_MINUTES * 60 * 1000,
        )
        await user.save()

        // there is no email service yet, so print the link in the server's terminal instead
        if (process.env.NODE_ENV !== 'test') {
          console.log(
            `Password reset link for ${email}: http://localhost:5173/reset-password?token=${token}`,
          )
        }
      }

      res.json({ status: RESET_SENT })
    } catch (err) {
      res.status(500).json({ error: 'Could not send the reset link.' })
    }
  },
)

router.post(
  '/reset-password',
  body('password')
    .isLength({ min: 8 })
    .withMessage('Your password must be at least 8 characters.'),
      body('password')
    .isLength({ max: 72 })
    .withMessage('Your password can be at most 72 characters.'),
  body('confirm')
    .custom((confirm, { req }) => confirm === req.body.password)
    .withMessage('The passwords do not match.'),
  body('token').isString().notEmpty().withMessage(INVALID_RESET_LINK),
  validate,
  async (req, res) => {
    try {
      // find the account whose token matches and hasn't expired
      const user = await User.findOne({
        resetTokenHash: User.hashResetToken(req.body.token),
        resetTokenExpires: { $gt: new Date() },
      })
      if (!user) {
        return res.status(400).json({ error: INVALID_RESET_LINK })
      }

      // the User model hashes the new password when it's saved; the link only works once
      user.password = req.body.password
      user.resetTokenHash = null
      user.resetTokenExpires = null
      await user.save()

      res.json({ status: 'Your password has been updated.' })
    } catch (err) {
      res.status(500).json({ error: 'Could not update your password.' })
    }
  },
)
export default router
