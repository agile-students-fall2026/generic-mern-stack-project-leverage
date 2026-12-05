import express from 'express'
import ShareLink from '../models/ShareLink.js'
import Report from '../models/Report.js'

const router = express.Router()

//find the share link by its id, then the renter's report
router.get('/:linkId', async (req, res) => {
  try {
    const link = await ShareLink.findOne({ id: req.params.linkId })
    if (!link) {
      return res.status(404).json({ error: 'Link not found' })
    }

    const report = await Report.findOne({ user: link.user })
    if (!report) {
      return res.status(404).json({ error: 'Report not found' })
    }

    // only send the sections the renter chose to share
    const sharedSections = {}
    if (link.active) {
      if (report.sections.includes('months')) {
        sharedSections.monthsVerified = report.monthsVerified
      }

      if (report.sections.includes('onTime')) {
        sharedSections.onTimePayments = report.onTimePayments
        sharedSections.totalPayments = report.totalPayments
      }

      if (report.sections.includes('income')) {
        sharedSections.incomeStability = report.incomeStability
      }

      if (report.sections.includes('rentToIncome')) {
        sharedSections.rentToIncomePercent = report.rentToIncomePercent
      }
    }

    res.json({
      id: link.id,
      renterFirstName: report.renterFirstName,
      linkActive: link.active,
      verifiedOn: report.verifiedOn,
      sharedSections,
    })
  } catch (err) {
    res.status(500).json({ error: 'Could not load this report.' })
  }
})
export default router
