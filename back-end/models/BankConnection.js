import mongoose from 'mongoose'

// Store one bank connection per renter.
const bankConnectionSchema = new mongoose.Schema(
  {
    // Link this connection to its logged-in user.
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },

    // New renters start disconnected.
    connected: { type: Boolean, required: true, default: false },

    // Save the bank name when the renter connects.
    bankName: { type: String, default: null },
  },
  // Add createdAt and updatedAt automatically.
  { timestamps: true },
)

// Export the model used by the bank connection routes.
export default mongoose.model('BankConnection', bankConnectionSchema)
