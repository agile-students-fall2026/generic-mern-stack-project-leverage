import mongoose from 'mongoose'

const { Schema } = mongoose

// average rent by year for one area, the same fields as back-end/data/rent-trends.json
const rentTrendSchema = new Schema(
  {
    areaId: { type: String, required: true, unique: true },
    points: [
      {
        _id: false,
        year: { type: Number, required: true },
        averageRent: { type: Number, required: true },
      },
    ],
  },
  { timestamps: true },
)

export default mongoose.model('RentTrend', rentTrendSchema)
