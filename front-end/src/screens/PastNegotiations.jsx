import { useEffect, useState } from 'react'
import Button from '../components/ui/Button.jsx'
import Card from '../components/ui/Card.jsx'
import ScreenTitle from '../components/ui/ScreenTitle.jsx'
import { getOutcomes } from '../data/api.js'
import { formatDate, formatRent } from '../data/format.js'
import { OUTCOMES } from '../data/outcomes.js'

// the label the Record outcome screen shows for a saved outcome value
function outcomeLabel(value) {
  const option = OUTCOMES.find(item => item.value === value)
  if (option) {
    return option.label
  }
  return value
}

export default function PastNegotiations() {
  const [negotiations, setNegotiations] = useState(null)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    getOutcomes()
      .then(setNegotiations)
      .catch(err => setLoadError(err.message))
  }, [])

  if (loadError) {
    return (
      <p className="text-sm text-negative" role="alert">
        {loadError}
      </p>
    )
  }

  if (!negotiations) {
    return <p className="text-sm text-muted">Loading your past negotiations…</p>
  }

  return (
    <div>
      <ScreenTitle
        title="Past negotiations"
        subtitle={
          negotiations.length > 0
            ? 'What happened with each apartment you negotiated for.'
            : "You haven't recorded any outcomes yet."
        }
      />

      {negotiations.length === 0 ? (
        <Button to="/negotiate">Start a negotiation</Button>
      ) : (
        <ul className="space-y-3">
          {negotiations.map(item => (
            <li key={item.checkId}>
              <Card to={`/negotiate/${item.checkId}/outcome`}>
                <div className="flex items-start justify-between gap-3">
                  <p className="font-semibold">
                    {item.address ?? 'Address not available'}
                  </p>
                  {item.askingRent && (
                    <p className="shrink-0 text-right text-sm">
                      Asking {formatRent(item.askingRent)}
                      {item.finalRent ? (
                        <span className="font-semibold">
                          {' '}
                          → {formatRent(item.finalRent)}/mo
                        </span>
                      ) : (
                        '/mo'
                      )}
                    </p>
                  )}
                </div>
                <p className="text-sm">{outcomeLabel(item.outcome)}</p>
                {item.note && (
                  <p className="mt-1 text-sm text-muted">{item.note}</p>
                )}
                <p className="mt-2 text-xs text-muted">
                  Last updated{' '}
                  {formatDate(
                    new Date(item.updatedAt).toLocaleDateString('en-CA'),
                  )}
                </p>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
