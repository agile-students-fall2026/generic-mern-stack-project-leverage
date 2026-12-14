import { formatDate } from '../../data/format.js'

// the Verified line, worded the same on the renter's and the landlord's screens
export default function VerifiedBadge({ date, className = '' }) {
  return (
    <p
      className={`inline-block border border-accent bg-accent-soft px-3 py-1.5 text-sm font-semibold text-accent ${className}`}
    >
      ✓ Verified by Leverage on {formatDate(date)}
    </p>
  )
}