import express from 'express'
import ShareLink from '../models/ShareLink.js'
import Report from '../models/Report.js'

const router = express.Router()

//find the share link by its id, then the renter's report
router.get('/:linkId', async (req, res) => {
  const link = await ShareLink.findOne({ id: req.params.linkId })
  if (!link) {
    return res.status(404).json({ error: 'Link not found' })
  }

  const report = await Report.findOne({ user: link.user })
  if (!report) {
    return res.status(404).json({ error: 'Report not found' })
  }

  res.json(report)
})
export default router
