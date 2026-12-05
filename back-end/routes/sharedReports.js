import express from 'express'
import ShareLink from '../models/ShareLink.js'

const router = express.Router()

//find the share link by its id, 404 if there isnt one
router.get('/:linkId', async (req, res) => {
  const link = await ShareLink.findOne({ id: req.params.linkId })
  if (!link) {
    return res.status(404).json({ error: 'Link not found' })
  }
  res.json(link)
})

export default router
