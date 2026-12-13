// add after requireAuth on routes that save a renter's own data
export default function requireRenter(req, res, next) {
  if (req.user.role !== 'renter') {
    return res.status(403).json({ error: 'Only renters can do this.' })
  }
  next()
}