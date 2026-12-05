import express from 'express'
import requireAuth from '../middleware/auth.js'
import LinkOpen from '../models/LinkOpen.js'

const router = express.Router()

// a report counts as new for a week after the landlord first opened it
const NEW_FOR_DAYS = 7

// "Maya Rahman" becomes "Maya R."
const shortName = name => {
  const [first, last] = name.split(' ')
  return last ? `${first} ${last[0]}.` : first
}

// the reports the logged-in landlord has opened, newest first
router.get('/reports', requireAuth, async (req, res) => {
  if (req.user.role !== 'landlord') {
    return res
      .status(403)
      .json({ error: 'Only landlords can see received reports.' })
  }

  try {
    // oldest first, so the first time the landlord opened each link comes first
    const opens = await LinkOpen.find({ landlord: req.user._id })
      .sort({ createdAt: 1 })
      .populate('renter', 'name')

    const newSince = Date.now() - NEW_FOR_DAYS * 24 * 60 * 60 * 1000

    // keep one entry per link, from the first time it was opened
    const reports = []
    const seenLinks = new Set()
    for (const open of opens) {
      // skip links already listed, and renters who deleted their account
      if (seenLinks.has(open.linkId) || !open.renter) continue
      seenLinks.add(open.linkId)

      reports.push({
        id: open.linkId,
        renterName: shortName(open.renter.name),
        sharedOn: open.createdAt.toISOString().slice(0, 10),
        isNew: open.createdAt.getTime() > newSince,
      })
    }

    res.json(reports.reverse())
  } catch (err) {
    res.status(500).json({ error: 'Could not load your received reports.' })
  }
})

export default router
