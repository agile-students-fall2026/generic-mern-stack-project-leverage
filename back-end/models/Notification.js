import mongoose from 'mongoose'

const { Schema } = mongoose

// one notification for one user, the same fields as back-end/data/notifications.json
const notificationSchema = new Schema({
  id: { type: String, required: true, unique: true },
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  // the same kinds as the notification settings
  kind: {
    type: String,
    enum: ['rentChanges', 'reportOpened', 'leaseRenewal'],
    required: true,
  },
  title: { type: String, required: true },
  message: { type: String, required: true },
  link: { type: String, required: true },
  read: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
})

export default mongoose.model('Notification', notificationSchema)
