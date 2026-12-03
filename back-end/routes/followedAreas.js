import express from 'express'
import fs from 'fs'
import { body } from 'express-validator'
import requireAuth from '../middleware/auth.js'
import validate from '../middleware/validate.js'
import FollowedArea from '../models/FollowedArea.js'

// load the areas once, when the server starts
const areas = JSON.parse(
  fs.readFileSync(new URL('../data/areas.json', import.meta.url)),
)

const router = express.Router()

// the full area for each area the logged-in user follows, in the order they followed them
router.get('/', requireAuth, async (req, res) => {
  try {
    const followed = await FollowedArea.find({ user: req.user._id }).sort({
      createdAt: 1,
      _id: 1,
    })
    const followedAreas = followed
      .map(item => areas.find(area => area.id === item.areaId))
      .filter(area => area)
    res.json(followedAreas)
  } catch (err) {
    res.status(500).json({ error: 'Could not load your followed areas.' })
  }
})

// check the area and the follow choice before they go into the database
const followChecks = [
  body('areaId')
    .custom(areaId => areas.some(area => area.id === areaId))
    .withMessage('No area with this ID'),
  body('following')
    .custom(following => typeof following === 'boolean')
    .withMessage('Please send following as true or false.'),
]

// follow (following: true) or unfollow (following: false) an area for the logged-in user
router.post('/', requireAuth, followChecks, validate, async (req, res) => {
  const { areaId, following } = req.body
  const follow = { user: req.user._id, areaId }

  try {
    if (following) {
      // following an area again keeps the first follow, so its place in the list doesn't change
      await FollowedArea.updateOne(follow, {}, { upsert: true })
    } else {
      await FollowedArea.deleteOne(follow)
    }
    res.json({ areaId, following })
  } catch (err) {
    res.status(500).json({ error: 'Could not save your followed areas.' })
  }
})

export default router
