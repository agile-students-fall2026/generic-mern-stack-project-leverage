import express from 'express'
import { body } from 'express-validator'
import requireAuth from '../middleware/auth.js'
import validate from '../middleware/validate.js'
import User from '../models/User.js'
import ApartmentCheck from '../models/ApartmentCheck.js'
import BankConnection from '../models/BankConnection.js'
import FollowedArea from '../models/FollowedArea.js'
import Notification from '../models/Notification.js'
import NotificationSettings from '../models/NotificationSettings.js'
import Outcome from '../models/Outcome.js'
import Report from '../models/Report.js'
import ShareLink from '../models/ShareLink.js'
import LinkOpen from '../models/LinkOpen.js'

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
  body('name')
    .isLength({ max: 80 })
    .withMessage('Your name can be at most 80 characters.'),
  body('email')
    .trim()
    .isEmail()
    .withMessage('Please enter a valid email address.'),
    body('city').optional({ values: 'falsy' }).trim(),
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
      req.user.city = city || ''
      await req.user.save()

      res.json(profileOf(req.user))
    } catch (err) {
      res.status(500).json({ error: 'Could not save your profile.' })
    }
  },
)

// delete the logged-in user's account and everything saved for them
router.post(
  '/delete',
  requireAuth,
  body('password').notEmpty().withMessage('Please enter your password.'),
  validate,
  async (req, res) => {
    // ask for the password again so nobody can delete an account by accident
    if (!req.user.validPassword(String(req.body.password))) {
      return res.status(401).json({ error: 'Incorrect password.' })
    }

    const user = req.user._id

    try {
      // every model that stores this user's own data
      await Promise.all([
        ApartmentCheck.deleteMany({ user }),
        BankConnection.deleteMany({ user }),
        FollowedArea.deleteMany({ user }),
        Notification.deleteMany({ user }),
        NotificationSettings.deleteMany({ user }),
        Outcome.deleteMany({ user }),
        Report.deleteMany({ user }),
        ShareLink.deleteMany({ user }),
        // the times their links were opened, and the links they opened as a landlord
        LinkOpen.deleteMany({ $or: [{ renter: user }, { landlord: user }] }),
      ])

      // then the account itself
      await User.deleteOne({ _id: user })

      res.json({ status: 'Your account has been deleted.' })
    } catch (err) {
      res.status(500).json({ error: 'Could not delete your account.' })
    }
  },
)

export default router
