import express from 'express'
import ApartmentCheck from '../models/ApartmentCheck.js'
import Comparable from '../models/Comparable.js'

// only the fields the Comparables screen uses, without the database's own fields
const COMPARABLE_FIELDS =
  'id checkId address areaId rent bedrooms bathrooms distanceMiles imageUrl -_id'

const router = express.Router()

// apartments in the same area as a check, only the ones with the same bedrooms and bathrooms
router.get('/:checkId', async (req, res) => {
  try {
    const check = await ApartmentCheck.findOne({ id: req.params.checkId })
    if (!check) {
      return res.status(404).json({ error: 'Apartment check not found.' })
    }
    // match by area and size, not by check ID, so a new check gets comparables too
    // (only the seeded checks have comparables saved with their own check ID)
    const result = await Comparable.find({
      areaId: check.areaId,
      bedrooms: check.bedrooms,
      bathrooms: check.bathrooms,
    })
      .sort({ _id: 1 })
      .select(COMPARABLE_FIELDS)
      .lean()
    res.json(result)
  } catch (err) {
    res.status(500).json({ error: 'Could not load the comparable apartments.' })
  }
})

export default router
