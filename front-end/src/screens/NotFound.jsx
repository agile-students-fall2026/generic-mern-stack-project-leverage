import { useEffect, useState } from 'react'
import Button from '../components/ui/Button.jsx'
import { getMe, hasToken } from '../data/api.js'

// where the button takes each kind of user
const RENTER_HOME = { label: 'Go to Home', to: '/' }
const LANDLORD_HOME = { label: 'Go to Home', to: '/landlord' }
const LOG_IN = { label: 'Log in', to: '/login' }

export default function NotFound() {
  // a logged-out user goes to Log in; for a logged-in user we wait for their role
  const [way, setWay] = useState(hasToken() ? null : LOG_IN)

  useEffect(() => {
    if (!hasToken()) return
    getMe()
      .then(user =>
        setWay(user.role === 'landlord' ? LANDLORD_HOME : RENTER_HOME),
      )
      // a token that no longer works means the user has to log in again
      .catch(() => setWay(LOG_IN))
  }, [])

  return (
    <div className="px-5 py-10">
      <p className="mb-8 text-lg font-bold tracking-tight">Leverage</p>
      <h1 className="mb-2 text-2xl font-semibold">Page not found</h1>
      <p className="mb-6 text-sm text-muted">
        This page doesn't exist or has moved.
      </p>
      {way && <Button to={way.to}>{way.label}</Button>}
    </div>
  )
}
