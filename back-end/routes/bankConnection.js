import express from 'express'
import { body } from 'express-validator'
import requireAuth from '../middleware/auth.js'
import requireRenter from '../middleware/requireRenter.js'
import validate from '../middleware/validate.js'
import BankConnection from '../models/BankConnection.js'
import Report from '../models/Report.js'
import ShareLink from '../models/ShareLink.js'

// Mock payment history for a newly connected bank. It stands in for a real bank API,
// which is not part of this project. The report made from it is saved in the database.
const startingReport = {
  monthsVerified: 26,
  onTimePayments: 25,
  totalPayments: 26,
  incomeStability: 'Stable',
  rentToIncomePercent: 31,
}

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
  requireRenter,
  body('connected')
    .optional()
    .isBoolean({ strict: true })
    .withMessage('Connected must be true or false.')
    .toBoolean(true),
  validate,
  async (req, res) => {
    const connected = req.body?.connected !== false

    try {
      // Update the renter's saved connection, or create it the first time.
      await BankConnection.findOneAndUpdate(
        { user: req.user._id },
        { connected, bankName: connected ? 'Chase' : null },
        { upsert: true },
      )

            // Turn off every share link when the renter disconnects, so landlords can't keep seeing the report.
      if (!connected) {
        await ShareLink.updateMany({ user: req.user._id }, { active: false })
      }

      // The first time a renter connects, create their report so the Reliability Report screen has data.
      if (connected) {
        await Report.findOneAndUpdate(
          { user: req.user._id },
          {
            $setOnInsert: {
              ...startingReport,
              renterFirstName: req.user.name.split(' ')[0],
              bankName: 'Chase',
              verifiedOn: new Date().toISOString().slice(0, 10),
            },
          },
          { upsert: true },
        )
      }

      res.json({ connected })
    } catch (err) {
      res.status(500).json({ error: 'Could not save your bank connection.' })
    }
  },
)

export default router
