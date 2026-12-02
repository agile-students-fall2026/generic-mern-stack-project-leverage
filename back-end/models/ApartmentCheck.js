import mongoose from 'mongoose'

const { Schema } = mongoose

// one apartment a renter checked, the same fields as back-end/data/apartment-checks.json
const apartmentCheckSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    address: { type: String, required: true },
    areaId: { type: String, required: true },
    askingRent: { type: Number, required: true },
    bedrooms: { type: Number, required: true },
    bathrooms: { type: Number, required: true },
    rangeLow: { type: Number, required: true },
    rangeHigh: { type: Number, required: true },
    localAverage: { type: Number, required: true },
    percentVsAverage: { type: Number, required: true },
    checkedOn: { type: String, required: true },
  },
  { timestamps: true },
)

export default mongoose.model('ApartmentCheck', apartmentCheckSchema)
