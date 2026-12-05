import express from 'express'
import Area from '../models/Area.js'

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
