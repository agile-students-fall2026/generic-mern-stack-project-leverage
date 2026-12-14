import express from 'express'
import { body } from 'express-validator'
import requireAuth from '../middleware/auth.js'
import validate from '../middleware/validate.js'
import Outcome, { OUTCOME_VALUES } from '../models/Outcome.js'
import ApartmentCheck from '../models/ApartmentCheck.js'

const router = express.Router()

// the outcomes that ask for a final rent, the same as the Record outcome screen
const FINAL_RENT_OUTCOMES = ['rent-lowered', 'increase-reduced']
// only the fields the Record outcome screen uses
const toJSON = saved => ({
  outcome: saved.outcome,
  finalRent: saved.finalRent,
  note: saved.note,
  updatedAt: saved.updatedAt,
})

// all of the logged-in renter's outcomes, newest first, for the Past negotiations screen
router.get('/', requireAuth, async (req, res) => {
  try {
    const outcomes = await Outcome.find({ user: req.user._id }).sort({
      updatedAt: -1,
    })

    // the renter's apartment checks these outcomes are for, to show each address and asking rent
    const checks = await ApartmentCheck.find({
      user: req.user._id,
      id: { $in: outcomes.map(saved => saved.checkId) },
    })

    const list = outcomes.map(saved => {
      const check = checks.find(item => item.id === saved.checkId)
      return {
        checkId: saved.checkId,
        address: check ? check.address : null,
        askingRent: check ? check.askingRent : null,
        ...toJSON(saved),
      }
    })
    res.json(list)
  } catch (err) {
    res.status(500).json({ error: 'Could not load your past negotiations.' })
  }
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

// check the Record outcome form before it goes into the database
const outcomeChecks = [
  body('outcome').isIn(OUTCOME_VALUES).withMessage('Please choose an outcome.'),
  body('finalRent')
    .optional({ values: 'null' })
    .isFloat({ min: 100, max: 50000 })
    .withMessage('The final rent must be between $100 and $50,000.')
    .toFloat(),
  body('note')
    .optional()
    .isString()
    .withMessage('The note must be text.')
    .trim()
    .isLength({ max: 280 })
    .withMessage('The note can be at most 280 characters.'),
]

// save the Record outcome form for the logged-in renter
router.post(
  '/:checkId',
  requireAuth,
  outcomeChecks,
  validate,
  async (req, res) => {
    const { outcome, finalRent, note } = req.body

    try {
      // only save an outcome for one of the renter's own apartment checks
      const check = await ApartmentCheck.findOne({
        id: req.params.checkId,
        user: req.user._id,
      })
      if (!check) {
        return res.status(404).json({ error: 'Apartment check not found.' })
      }

      // only Rent lowered and Increase reduced have a final rent, and it must be below the asking rent
      const hasFinalRent = FINAL_RENT_OUTCOMES.includes(outcome)
      if (hasFinalRent && finalRent != null && finalRent >= check.askingRent) {
        return res.status(400).json({
          error: `The final rent must be lower than the asking rent of $${check.askingRent.toLocaleString(
            'en-US',
          )}.`,
        })
      }

      // a second save for the same apartment updates the first one instead of adding another
      const saved = await Outcome.findOneAndUpdate(
        { user: req.user._id, checkId: req.params.checkId },
        {
          outcome,
          finalRent: hasFinalRent ? (finalRent ?? null) : null,
          note: note ?? '',
        },
        { upsert: true, new: true, runValidators: true },
      )
      res.json(toJSON(saved))
    } catch (err) {
      res.status(500).json({ error: 'Could not save the outcome.' })
    }
  },
)

export default router
