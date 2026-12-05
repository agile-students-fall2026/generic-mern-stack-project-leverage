import passport from 'passport'

// If the request has a valid token, the user is put on req.user; otherwise req.user stays empty.
const optionalAuth = (req, res, next) => {
  passport.authenticate('jwt', { session: false }, (err, user) => {
    if (user) {
      req.user = user
    }
    next()
  })(req, res, next)
}

export default optionalAuth
