import express from 'express'
import fs from 'fs'
import { body } from 'express-validator'
import requireAuth from '../middleware/auth.js'
import validate from '../middleware/validate.js'
import ShareLink from '../models/ShareLink.js'

// Still used by the rename and on/off route until it moves to the database.
let shareLinks = JSON.parse(
  fs.readFileSync(new URL('../data/share-links.json', import.meta.url)),
)

const router = express.Router()

// Return the logged-in renter's links, newest first.
router.get('/', requireAuth, async (req, res) => {
  try {
    const links = await ShareLink.find({ user: req.user._id }).sort({
      createdAt: -1,
    })
    res.json(links)
  } catch (err) {
    res.status(500).json({ error: 'Could not load your share links.' })
  }
})

// Save a new link for the logged-in renter.
router.post(
  '/',
  requireAuth,
  body('id')
    .matches(/^[a-z0-9]{12}$/)
    .withMessage('The link ID is not valid.'),
  body('url')
    .isURL({ require_tld: false })
    .withMessage('The link URL is not valid.'),
  body('sharedWith')
    .trim()
    .notEmpty()
    .withMessage('Please enter who you are sharing this link with.')
    .isLength({ max: 60 })
    .withMessage('The link name must be 60 characters or fewer.'),
  validate,
  async (req, res) => {
    const { id, url, sharedWith } = req.body

    try {
      // Every link needs its own ID, so a landlord can never open someone else's report.
      if (await ShareLink.exists({ id })) {
        return res.status(400).json({ error: 'This link already exists.' })
      }

      const link = await ShareLink.create({
        id,
        user: req.user._id,
        url,
        sharedWith,
        createdOn: new Date().toISOString().slice(0, 10),
        active: true,
      })
      res.status(201).json(link)
    } catch (err) {
      res.status(500).json({ error: 'Could not save your share link.' })
    }
  },
)

// Rename a link or change whether it is active.
router.post('/:linkId', (req, res) => {
  const linkIndex = shareLinks.findIndex(link => link.id === req.params.linkId)

  if (linkIndex === -1) {
    return res.status(404).json({ error: 'Share link not found.' })
  }

  const { sharedWith, active } = req.body || {}
  const hasSharedWith = typeof sharedWith !== 'undefined'
  const hasActive = typeof active !== 'undefined'

  if (!hasSharedWith && !hasActive) {
    return res
      .status(400)
      .json({ error: 'Provide a name or active status to update.' })
  }

  if (hasSharedWith && (typeof sharedWith !== 'string' || !sharedWith.trim())) {
    return res.status(400).json({ error: 'The link name cannot be empty.' })
  }

  if (hasActive && typeof active !== 'boolean') {
    return res
      .status(400)
      .json({ error: 'Active status must be true or false.' })
  }

  shareLinks[linkIndex] = {
    ...shareLinks[linkIndex],
    ...(hasSharedWith && { sharedWith: sharedWith.trim() }),
    ...(hasActive && { active }),
  }

  res.json(shareLinks[linkIndex])
})

export default router