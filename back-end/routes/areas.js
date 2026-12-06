import express from 'express'
import { matchedData, query } from 'express-validator'
import validate from '../middleware/validate.js'
import Area from '../models/Area.js'
import RentTrend from '../models/RentTrend.js'

// only the fields the screens use, without the database's own fields
const AREA_FIELDS =
  'id name borough zipCodes averageRent changePastYear popular -_id'

// Matches a typed area name, borough or ZIP code, and also a full address that mentions
// the area or one of its ZIP codes, the same way the Explore screen does.
function matchesSearch(area, search) {
  const text =
    `${area.name} ${area.borough} ${area.zipCodes.join(' ')}`.toLowerCase()
  if (text.includes(search)) {
    return true
  }
  return (
    search.includes(area.name.toLowerCase()) ||
    area.zipCodes.some(zipCode => search.includes(zipCode))
  )
}

const router = express.Router()

// every area, in the order they were added, loaded from the database
router.get('/', async (req, res) => {
  const search = (req.query.search || '').trim().toLowerCase()
  const filter = req.query.popular === 'true' ? { popular: true } : {}

  try {
    let result = await Area.find(filter)
      .sort({ _id: 1 })
      .select(AREA_FIELDS)
      .lean()
    if (search) {
      result = result.filter(area => matchesSearch(area, search))
    }
    res.json(result)
  } catch (err) {
    res.status(500).json({ error: 'Could not load the areas.' })
  }
})

// both area IDs have to be sent, and they have to be different areas
const compareChecks = [
  query('first')
    .isString()
    .withMessage('Please choose the first area.')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Please choose the first area.'),
  query('second')
    .isString()
    .withMessage('Please choose the second area.')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Please choose the second area.')
    .custom((second, { req }) => second !== String(req.query.first).trim())
    .withMessage('Please choose two different areas.'),
]

// two areas side by side, each with its rent trend points by year
// this has to come before /:areaId, or "compare" would be read as an area ID
router.get('/compare', compareChecks, validate, async (req, res) => {
  const { first: firstId, second: secondId } = matchedData(req)
  const ids = [firstId, secondId]

  try {
    const areas = await Area.find({ id: { $in: ids } })
      .select(AREA_FIELDS)
      .lean()
    if (areas.length < ids.length) {
      return res.status(404).json({ error: 'No area with this ID' })
    }
    const trends = await RentTrend.find({ areaId: { $in: ids } }).lean()

    // each area with its points, an area without a rent trend gets an empty list
    const [first, second] = ids.map(id => {
      const area = areas.find(item => item.id === id)
      const trend = trends.find(item => item.areaId === id)
      return { ...area, points: trend ? trend.points : [] }
    })
    res.json({ first, second })
  } catch (err) {
    res.status(500).json({ error: 'Could not compare the areas.' })
  }
})

// one area by its ID, loaded from the database
router.get('/:areaId', async (req, res) => {
  try {
    const area = await Area.findOne({ id: req.params.areaId })
      .select(AREA_FIELDS)
      .lean()
    if (!area) {
      return res.status(404).json({ error: 'No area with this ID' })
    }
    res.json(area)
  } catch (err) {
    res.status(500).json({ error: 'Could not load the area.' })
  }
})

export default router
