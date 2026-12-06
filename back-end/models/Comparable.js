import mongoose from 'mongoose'

const { Schema } = mongoose

// one apartment near an apartment check, the same fields as back-end/data/comparables.json
const comparableSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    checkId: { type: String, required: true },
    address: { type: String, required: true },
    areaId: { type: String, required: true },
    rent: { type: Number, required: true },
    bedrooms: { type: Number, required: true },
    bathrooms: { type: Number, required: true },
    distanceMiles: { type: Number, required: true },
    imageUrl: { type: String, default: '' },
  },
  { timestamps: true },
)

export default mongoose.model('Comparable', comparableSchema)
