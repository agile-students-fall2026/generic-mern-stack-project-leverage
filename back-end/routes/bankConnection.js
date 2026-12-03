import express from 'express'
import { body } from 'express-validator'
import requireAuth from '../middleware/auth.js'
import validate from '../middleware/validate.js'
import BankConnection from '../models/BankConnection.js'

const router = express.Router()

// Return the logged-in renter's bank connection. Renters with no saved connection are not connected.
router.get('/', requireAuth, async (req, res) => {
  try {
    const bankConnection = await BankConnection.findOne({ user: req.user._id })

    if (!bankConnection?.connected) {
      return res.json({ connected: false })
    }

    res.json({ connected: true, bankName: bankConnection.bankName })
  } catch (err) {
    res.status(500).json({ error: 'Could not load your bank connection.' })
  }
})

// Connect the demo bank (Chase), or disconnect when connected is false.
router.post(
  '/',
  requireAuth,
  body('connected')
    .optional()
    .isBoolean({ strict: true })
    .withMessage('Connected must be true or false.')
    .toBoolean(true),
  validate,
  async (req, res) => {
    const connected = req.body.connected !== false

    try {
      // Update the renter's saved connection, or create it the first time.
      await BankConnection.findOneAndUpdate(
        { user: req.user._id },
        { connected, bankName: connected ? 'Chase' : null },
        { upsert: true },
      )
      res.json({ connected })
    } catch (err) {
      res.status(500).json({ error: 'Could not save your bank connection.' })
    }
  },
)

export default router