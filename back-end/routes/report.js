import express from 'express'
import { body } from 'express-validator'
import requireAuth from '../middleware/auth.js'
import validate from '../middleware/validate.js'
import Report, { REPORT_SECTIONS } from '../models/Report.js'
import BankConnection from '../models/BankConnection.js'

const router = express.Router()

// Return the logged-in renter's report.
router.get('/', requireAuth, async (req, res) => {
  try {
    const report = await Report.findOne({ user: req.user._id })

    if (!report) {
      return res.status(404).json({ error: 'Report not found.' })
    }

    res.json(report)
  } catch (err) {
    res.status(500).json({ error: 'Could not load your report.' })
  }
})

// Save the sections the renter chose to share.
router.post(
  '/sections',
  requireAuth,
  body('sections')
    .isArray()
    .withMessage('Please provide the selected sections.'),
  body('sections.*')
    .isIn(REPORT_SECTIONS)
    .withMessage('Please choose only known report sections.'),
  validate,
  async (req, res) => {
    try {
      const report = await Report.findOneAndUpdate(
        { user: req.user._id },
        { sections: req.body.sections },
        { new: true },
      )

      if (!report) {
        return res.status(404).json({ error: 'Report not found.' })
      }

      res.json({ sections: report.sections })
    } catch (err) {
      res.status(500).json({ error: 'Could not save your report sections.' })
    }
  },
)

// Refresh the logged-in renter's report with their latest payment.
// Real bank data is not part of this sprint, so the latest month is a mock on-time payment.
router.post('/refresh', requireAuth, async (req, res) => {
  try {
    const bankConnection = await BankConnection.findOne({ user: req.user._id })
    if (!bankConnection?.connected) {
      return res
        .status(400)
        .json({ error: 'Connect your bank before refreshing your report.' })
    }

    const report = await Report.findOne({ user: req.user._id })
    if (!report) {
      return res.status(404).json({ error: 'Report not found.' })
    }

    // Add the latest month only once, the first time the report is refreshed that month.
    const today = new Date().toISOString().slice(0, 10)
    if (report.verifiedOn.slice(0, 7) !== today.slice(0, 7)) {
      report.monthsVerified += 1
      report.onTimePayments += 1
      report.totalPayments += 1
    }
    report.verifiedOn = today

    await report.save()
    res.json(report)
  } catch (err) {
    res.status(500).json({ error: 'Could not refresh your report.' })
  }
})

export default router
