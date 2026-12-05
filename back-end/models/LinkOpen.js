import mongoose from 'mongoose'

const { Schema } = mongoose

// One row each time someone opens a renter's shared report link.
// createdAt (from timestamps) is when it was opened.
const linkOpenSchema = new Schema(
  {
    // the share link that was opened
    linkId: { type: String, required: true },

    // whose report it is
    renter: { type: Schema.Types.ObjectId, ref: 'User', required: true },

    // the landlord who opened it, or null if they weren't logged in
    landlord: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true },
)

export default mongoose.model('LinkOpen', linkOpenSchema)
