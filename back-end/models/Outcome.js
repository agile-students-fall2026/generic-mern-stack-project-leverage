import mongoose from 'mongoose'

const { Schema } = mongoose

// the same choices as the Record outcome screen
export const OUTCOME_VALUES = [
  'rent-lowered',
  'increase-reduced',
  'accepted-as-proposed',
  'application-accepted',
  'application-rejected',
  'no-response',
]

// what happened after a renter negotiated for one apartment check
const outcomeSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    checkId: { type: String, required: true },
    outcome: { type: String, enum: OUTCOME_VALUES, required: true },
    finalRent: { type: Number, default: null },
    note: { type: String, default: '' },
  },
  { timestamps: true },
)

// each renter has at most one outcome per apartment check
outcomeSchema.index({ user: 1, checkId: 1 }, { unique: true })

export default mongoose.model('Outcome', outcomeSchema)
