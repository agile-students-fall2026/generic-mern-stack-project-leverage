import mongoose from 'mongoose'

const { Schema } = mongoose

// which kinds of notifications one user wants, every kind is on until they turn it off
const notificationSettingsSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    rentChanges: { type: Boolean, default: true },
    reportOpened: { type: Boolean, default: true },
    leaseRenewal: { type: Boolean, default: true },
  },
  { timestamps: true },
)

export default mongoose.model(
  'NotificationSettings',
  notificationSettingsSchema,
)
