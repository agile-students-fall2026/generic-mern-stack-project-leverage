import express from 'express'
import RentTrend from '../models/RentTrend.js'

const router = express.Router()

// the rent trend for one area, loaded from the database
router.get('/:areaId', async (req, res) => {
  try {
    const trend = await RentTrend.findOne({ areaId: req.params.areaId })
      .select('areaId points -_id')
      .lean()
    if (!trend) {
      return res.status(404).json({ error: 'No rent trend for this area' })
    }
    res.json(trend)
  } catch (err) {
    res.status(500).json({ error: 'Could not load the rent trend.' })
  }
})

export default router
