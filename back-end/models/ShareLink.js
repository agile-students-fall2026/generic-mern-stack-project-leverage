import mongoose from 'mongoose'

const { Schema } = mongoose

// One private link to a renter's report, with the same fields as back-end/data/share-links.json.
const shareLinkSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },

    // Link this share link to its logged-in user.
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    url: { type: String, required: true },
    sharedWith: { type: String, required: true, maxlength: 60 },
    createdOn: { type: String, required: true },
    active: { type: Boolean, default: true },
    lastOpenedAt: { type: Date, default: null },
  },
  { timestamps: true },
)

export default mongoose.model('ShareLink', shareLinkSchema)
