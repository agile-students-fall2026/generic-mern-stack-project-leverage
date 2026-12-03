import express from 'express'
import fs from 'fs'
import { body } from 'express-validator'
import requireAuth from '../middleware/auth.js'
import validate from '../middleware/validate.js'
import NotificationSettings from '../models/NotificationSettings.js'

// load the notifications once, when the server starts
const notifications = JSON.parse(
  fs.readFileSync(new URL('../data/notifications.json', import.meta.url)),
)

const router = express.Router()

// all notifications, newest first
router.get('/', (req, res) => {
  const sortedNotifications = [...notifications].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  )
  res.json(sortedNotifications)
})

// marks one notification as read, or all of them when no id is sent
// this is kept in memory until the server restarts, the database comes in Sprint 3
router.post('/read', (req, res) => {
  let notificationId = null
  if (req.body) {
    notificationId = req.body.id
  }

  if (notificationId) {
    const notification = notifications.find(item => item.id === notificationId)
    if (!notification) {
      return res.status(404).json({ error: 'Notification not found.' })
    }
    notification.read = true
  } else {
    for (const notification of notifications) {
      notification.read = true
    }
  }

  res.json({ success: true })
})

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
