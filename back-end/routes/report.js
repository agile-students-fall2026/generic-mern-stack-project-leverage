import express from 'express'
import { body } from 'express-validator'
import requireAuth from '../middleware/auth.js'
import validate from '../middleware/validate.js'
import Report, { REPORT_SECTIONS } from '../models/Report.js'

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

export default router