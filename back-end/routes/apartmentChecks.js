import express from 'express'
import { body } from 'express-validator'
import requireAuth from '../middleware/auth.js'
import requireRenter from '../middleware/requireRenter.js'
import validate from '../middleware/validate.js'
import ApartmentCheck from '../models/ApartmentCheck.js'
import Area from '../models/Area.js'

// finds the area an address is in, by the area's name or one of its zip codes
async function findArea(address) {
  const areas = await Area.find()
  const text = address.toLowerCase()
  for (const area of areas) {
    if (text.includes(area.name.toLowerCase())) {
      return area
    }
    for (const zipCode of area.zipCodes) {
      if (text.includes(zipCode)) {
        return area
      }
    }
  }
  return null
}
const router = express.Router()

// the logged-in user's checks, newest first
router.get('/', requireAuth, async (req, res) => {
  try {
    const checks = await ApartmentCheck.find({ user: req.user._id }).sort({
      checkedOn: -1,
      createdAt: -1,
    })
    res.json(checks)
  } catch (err) {
    res.status(500).json({ error: 'Could not load your apartment checks.' })
  }
})

// one of the logged-in user's checks by its id
router.get('/:checkId', requireAuth, async (req, res) => {
  try {
    const check = await ApartmentCheck.findOne({
      id: req.params.checkId,
      user: req.user._id,
    })
    if (check) {
      res.json(check)
    } else {
      res.status(404).json({ error: 'Apartment check not found.' })
    }
  } catch (err) {
    res.status(500).json({ error: 'Could not load your apartment check.' })
  }
})

// the same messages the form showed before
const rentMessage = 'Please enter the address and the asking rent.'
const roomsMessage = 'Please choose the number of bedrooms and bathrooms.'
const addressMessage = 'Please keep the address to 200 characters or fewer.'
const rangeMessage = 'Please enter an asking rent between $100 and $50,000.'

// works out the fair-price result for a new apartment and saves it for the logged-in user
router.post(
  '/',
  requireAuth,
  requireRenter,
  body('address')
    .trim()
    .notEmpty()
    .withMessage(rentMessage)
    .isLength({ max: 200 })
    .withMessage(addressMessage),
  // a missing or negative rent gets the first message, a rent outside the range gets the second
  body('askingRent')
    .isFloat({ gt: 0 })
    .withMessage(rentMessage)
    .isFloat({ min: 100, max: 50000 })
    .withMessage(rangeMessage)
    .toFloat(),
  // bedrooms 0 (studio) to 4 (4+), bathrooms 1 to 3 (3+), the same choices as the form
  body('bedrooms').isInt({ min: 0, max: 4 }).withMessage(roomsMessage).toInt(),
  body('bathrooms').isInt({ min: 1, max: 3 }).withMessage(roomsMessage).toInt(),
  validate,
  async (req, res) => {
    const { address, askingRent, bedrooms, bathrooms } = req.body

    try {
      const area = await findArea(address)
      if (!area) {
        return res.status(400).json({
          error:
            'We could not find that area. Add the neighborhood or ZIP code to the address.',
        })
      }

      const localAverage = area.averageRent
      // percent above (+) or below (-) the local average, to one decimal
      const percentVsAverage =
        Math.round(((askingRent - localAverage) / localAverage) * 1000) / 10

      const check = await ApartmentCheck.create({
        id: `chk-${crypto.randomUUID().slice(0, 8)}`,
        user: req.user._id,
        address: address,
        areaId: area.id,
        askingRent: askingRent,
        bedrooms: bedrooms,
        bathrooms: bathrooms,
        rangeLow: Math.round(localAverage * 0.95),
        rangeHigh: Math.round(localAverage * 1.05),
        localAverage: localAverage,
        percentVsAverage: percentVsAverage,
        checkedOn: new Date().toISOString().slice(0, 10),
      })
      res.json(check)
    } catch (err) {
      res.status(500).json({ error: 'Could not save your apartment check.' })
    }
  },
)

export default router
