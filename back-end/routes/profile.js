import express from 'express'
import { body } from 'express-validator'
import requireAuth from '../middleware/auth.js'
import validate from '../middleware/validate.js'
import User from '../models/User.js'

const router = express.Router()

// only the fields the Profile screen shows, never the password
const profileOf = user => ({
  name: user.name,
  email: user.email,
  city: user.city,
})

// the logged-in user's profile
router.get('/', requireAuth, (req, res) => {
  res.json(profileOf(req.user))
})

// update the logged-in user's name, email and city
router.post(
  '/',
  requireAuth,
  body('name').trim().notEmpty().withMessage('Please enter your name.'),
  body('email')
    .trim()
    .isEmail()
    .withMessage('Please enter a valid email address.'),
  body('city').trim().notEmpty().withMessage('Please enter your city.'),
  validate,
  async (req, res) => {
    const { name, city } = req.body
    const email = req.body.email.toLowerCase()

    try {
      // the new email can't belong to someone else
      const taken = await User.findOne({ email, _id: { $ne: req.user._id } })
      if (taken) {
        return res
          .status(400)
          .json({ error: 'An account with this email already exists.' })
      }

      req.user.name = name
      req.user.email = email
      req.user.city = city
      await req.user.save()

      res.json(profileOf(req.user))
    } catch (err) {
      res.status(500).json({ error: 'Could not save your profile.' })
    }
  },
)

export default router