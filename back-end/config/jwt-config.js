import { ExtractJwt, Strategy as JwtStrategy } from 'passport-jwt'
import User from '../models/User.js'

// read the token from the "Authorization: JWT <token>" header, as in the professor's example
const jwtOptions = {
  jwtFromRequest: ExtractJwt.fromAuthHeaderWithScheme('jwt'),
  secretOrKey: process.env.JWT_SECRET,
}

// find the user the token belongs to
const jwtStrategy = new JwtStrategy(jwtOptions, async (payload, next) => {
  try {
    const user = await User.findById(payload.id)
    if (user) return next(null, user)
    return next(null, false, { message: 'User not found' })
  } catch (err) {
    return next(err, false)
  }
})

export default jwtStrategy
