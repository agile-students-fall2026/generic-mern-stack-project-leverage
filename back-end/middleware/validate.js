import { validationResult } from 'express-validator'

// stops the request with a 400 and the first error message when a check fails
export default function validate(req, res, next) {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    return res.status(400).json({ error: errors.array()[0].msg })
  }
  next()
}
