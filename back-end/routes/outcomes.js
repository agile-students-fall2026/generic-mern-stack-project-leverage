import express from 'express'
import requireAuth from '../middleware/auth.js'
import Outcome, { OUTCOME_VALUES } from '../models/Outcome.js'

const router = express.Router()

// only the fields the Record outcome screen uses
const toJSON = saved => ({
  outcome: saved.outcome,
  finalRent: saved.finalRent,
  note: saved.note,
  updatedAt: saved.updatedAt,
})

// the logged-in renter's saved outcome for one apartment check, or null if there isn't one
router.get('/:checkId', requireAuth, async (req, res) => {
  try {
    const saved = await Outcome.findOne({
      user: req.user._id,
      checkId: req.params.checkId,
    })
    res.json(saved ? toJSON(saved) : null)
  } catch (err) {
    res.status(500).json({ error: 'Could not load the outcome.' })
  }
})

// save the Record outcome form for the logged-in renter
router.post('/:checkId', requireAuth, async (req, res) => {
  const { outcome, finalRent, note } = req.body

  if (!OUTCOME_VALUES.includes(outcome)) {
    return res.status(400).json({ error: 'Please choose an outcome.' })
  }

  try {
    // a second save for the same apartment updates the first one instead of adding another
    const saved = await Outcome.findOneAndUpdate(
      { user: req.user._id, checkId: req.params.checkId },
      { outcome, finalRent: finalRent ?? null, note: note ?? '' },
      { upsert: true, new: true, runValidators: true }
    )
    res.json(toJSON(saved))
  } catch (err) {
    res.status(500).json({ error: 'Could not save the outcome.' })
  }
})

export default router
