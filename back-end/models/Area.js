import mongoose from 'mongoose'

const { Schema } = mongoose

// one NYC area, the same fields as back-end/data/areas.json
const areaSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    borough: { type: String, required: true },
    zipCodes: { type: [String], default: [] },
    averageRent: { type: Number, required: true },
    changePastYear: { type: Number, required: true },
    popular: { type: Boolean, default: false },
  },
  { timestamps: true },
)

export default mongoose.model('Area', areaSchema)
