import mongoose from 'mongoose'

const { Schema } = mongoose

// one area a user follows, areaId is an id from back-end/data/areas.json
const followedAreaSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    areaId: { type: String, required: true },
  },
  { timestamps: true },
)

// each user can follow an area only once
followedAreaSchema.index({ user: 1, areaId: 1 }, { unique: true })

export default mongoose.model('FollowedArea', followedAreaSchema)
