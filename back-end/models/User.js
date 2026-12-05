import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import crypto from 'crypto'

const { Schema } = mongoose

const userSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['renter', 'landlord'], default: 'renter' },
    city: { type: String, default: '' },
    // for "forgot password": the reset token, hashed, and when it stops working
    resetTokenHash: { type: String, default: null },
    resetTokenExpires: { type: Date, default: null },
  },
  { timestamps: true },
)

// hash the password before the user is saved, as in the professor's example
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return
  this.password = await bcrypt.hash(this.password, 10)
})

// reset tokens are saved hashed, like passwords
userSchema.statics.hashResetToken = token =>
  crypto.createHash('sha256').update(token).digest('hex')

// compare a password with the saved hash
userSchema.methods.validPassword = function (password) {
  return bcrypt.compareSync(password, this.password)
}

// a signed token for this user, valid for JWT_EXP_DAYS days
userSchema.methods.generateJWT = function () {
  const days = Number(process.env.JWT_EXP_DAYS) || 7
  return jwt.sign({ id: this._id }, process.env.JWT_SECRET, {
    expiresIn: `${days}d`,
  })
}

// what the front-end gets back: never the password
userSchema.methods.toAuthJSON = function () {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    token: this.generateJWT(),
  }
}

export default mongoose.model('User', userSchema)
