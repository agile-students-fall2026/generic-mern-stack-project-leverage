import express from 'express'
import { body } from 'express-validator'
import requireAuth from '../middleware/auth.js'
import requireRenter from '../middleware/requireRenter.js'
import validate from '../middleware/validate.js'
import ShareLink from '../models/ShareLink.js'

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
  requireRenter,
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

// Rename one of the logged-in renter's links, or turn it on or off.
router.post(
  '/:linkId',
  requireAuth,
  requireRenter,
  body()
    .custom(
      changes =>
        typeof changes?.sharedWith !== 'undefined' ||
        typeof changes?.active !== 'undefined',
    )
    .withMessage('Provide a name or active status to update.'),
  body('sharedWith')
    .optional()
    .isString()
    .withMessage('The link name cannot be empty.')
    .trim()
    .notEmpty()
    .withMessage('The link name cannot be empty.')
    .isLength({ max: 60 })
    .withMessage('The link name must be 60 characters or fewer.'),
  body('active')
    .optional()
    .isBoolean({ strict: true })
    .withMessage('Active status must be true or false.')
    .toBoolean(true),
  validate,
  async (req, res) => {
    const { sharedWith, active } = req.body

    try {
      // Only find the link if it belongs to this renter.
      const link = await ShareLink.findOneAndUpdate(
        { id: req.params.linkId, user: req.user._id },
        {
          ...(sharedWith !== undefined && { sharedWith }),
          ...(active !== undefined && { active }),
        },
        { new: true },
      )

      if (!link) {
        return res.status(404).json({ error: 'Share link not found.' })
      }

      res.json(link)
    } catch (err) {
      res.status(500).json({ error: 'Could not update your share link.' })
    }
  },
)

export default router
