import express from 'express'
import { body } from 'express-validator'
import requireAuth from '../middleware/auth.js'
import validate from '../middleware/validate.js'
import Notification from '../models/Notification.js'
import NotificationSettings from '../models/NotificationSettings.js'

// a kind is shown unless the user turned it off in their settings
function isKindOn(settings, kind) {
  if (!settings) {
    return true
  }
  return settings[kind] !== false
}

const router = express.Router()

// the logged-in user's notifications, newest first, without the kinds they turned off
router.get('/', requireAuth, async (req, res) => {
  try {
    const notifications = await Notification.find({
      user: req.user._id,
    }).sort({ createdAt: -1 })
    const settings = await NotificationSettings.findOne({ user: req.user._id })

    const shownNotifications = notifications.filter(notification =>
      isKindOn(settings, notification.kind),
    )
    res.json(shownNotifications)
  } catch (err) {
    res.status(500).json({ error: 'Could not load your notifications.' })
  }
})

// marks one of the user's notifications as read, or all of them when no id is sent
router.post(
  '/read',
  requireAuth,
  body('id').optional().isString().withMessage('Please choose a notification.'),
  validate,
  async (req, res) => {
    try {
      if (req.body.id) {
        const notification = await Notification.findOne({
          id: req.body.id,
          user: req.user._id,
        })
        if (!notification) {
          return res.status(404).json({ error: 'Notification not found.' })
        }
        notification.read = true
        await notification.save()
      } else {
        await Notification.updateMany({ user: req.user._id }, { read: true })
      }
      res.json({ success: true })
    } catch (err) {
      res.status(500).json({ error: 'Could not save your notifications.' })
    }
  },
)

// which kinds of notifications the logged-in user wants, all on if they never saved any
router.get('/settings', requireAuth, async (req, res) => {
  try {
    const settings = await NotificationSettings.findOne({ user: req.user._id })
    if (settings) {
      res.json(settings)
    } else {
      res.json({ rentChanges: true, reportOpened: true, leaseRenewal: true })
    }
  } catch (err) {
    res
      .status(500)
      .json({ error: 'Could not load your notification settings.' })
  }
})

// saves which kinds of notifications the logged-in user wants
router.post(
  '/settings',
  requireAuth,
  body('rentChanges')
    .isBoolean({ strict: true })
    .withMessage('Please turn rent changes on or off.'),
  body('reportOpened')
    .isBoolean({ strict: true })
    .withMessage('Please turn report views on or off.'),
  body('leaseRenewal')
    .isBoolean({ strict: true })
    .withMessage('Please turn lease renewals on or off.'),
  validate,
  async (req, res) => {
    const { rentChanges, reportOpened, leaseRenewal } = req.body

    try {
      let settings = await NotificationSettings.findOne({ user: req.user._id })
      if (settings) {
        settings.rentChanges = rentChanges
        settings.reportOpened = reportOpened
        settings.leaseRenewal = leaseRenewal
        await settings.save()
      } else {
        settings = await NotificationSettings.create({
          user: req.user._id,
          rentChanges,
          reportOpened,
          leaseRenewal,
        })
      }
      res.json(settings)
    } catch (err) {
      res
        .status(500)
        .json({ error: 'Could not save your notification settings.' })
    }
  },
)

export default router
