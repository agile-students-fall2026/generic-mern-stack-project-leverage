import express from 'express'
import ShareLink from '../models/ShareLink.js'
import Report from '../models/Report.js'
import LinkOpen from '../models/LinkOpen.js'
import Notification from '../models/Notification.js'
import optionalAuth from '../middleware/optionalAuth.js'

const router = express.Router()

//find the share link by its id, then the renter's report, and save that the link was opened
router.get('/:linkId', optionalAuth, async (req, res) => {
  try {
    const link = await ShareLink.findOne({ id: req.params.linkId })
    if (!link) {
      return res.status(404).json({ error: 'Link not found' })
    }

    const report = await Report.findOne({ user: link.user })
    if (!report) {
      return res.status(404).json({ error: 'Report not found' })
    }

    // save that the link was opened, unless it's turned off or the renter is viewing their own link
    const openedByRenter = req.user && req.user._id.equals(link.user)
    if (link.active && !openedByRenter) {
      const landlord = req.user?.role === 'landlord' ? req.user._id : null
      await LinkOpen.create({ linkId: link.id, renter: link.user, landlord })

      // tell the renter, at most once an hour per link, so reloading the page doesn't flood them
      const anHourAgo = Date.now() - 60 * 60 * 1000
      if (!link.lastOpenedAt || link.lastOpenedAt.getTime() < anHourAgo) {
        await Notification.create({
          id: `ntf-${crypto.randomUUID().slice(0, 8)}`,
          user: link.user,
          kind: 'reportOpened',
          title: 'Your report was viewed',
          message: `${link.sharedWith} opened your Reliability Report.`,
          link: '/share-links',
        })
      }

      await ShareLink.updateOne({ _id: link._id }, { lastOpenedAt: new Date() })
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
