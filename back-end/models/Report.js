import mongoose from 'mongoose'

const { Schema } = mongoose

// The sections a renter can choose to share.
export const REPORT_SECTIONS = ['months', 'onTime', 'income', 'rentToIncome']

// One Reliability Report per renter, with the same fields as back-end/data/report.json.
const reportSchema = new Schema(
  {
    // Link this report to its logged-in user.
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    renterFirstName: { type: String, required: true },
    bankName: { type: String, required: true },
    verifiedOn: { type: String, required: true },
    monthsVerified: { type: Number, required: true },
    onTimePayments: { type: Number, required: true },
    totalPayments: { type: Number, required: true },
    incomeStability: { type: String, required: true },
    rentToIncomePercent: { type: Number, required: true },

    // Every section is shared until the renter turns it off.
    sections: {
      type: [String],
      enum: REPORT_SECTIONS,
      default: REPORT_SECTIONS,
    },
  },
  { timestamps: true },
)

export default mongoose.model('Report', reportSchema)
