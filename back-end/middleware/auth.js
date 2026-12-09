import passport from 'passport'

// add this to any route that needs a logged-in user; the user is then req.user
const requireAuth = passport.authenticate('jwt', { session: false })

export default requireAuth
