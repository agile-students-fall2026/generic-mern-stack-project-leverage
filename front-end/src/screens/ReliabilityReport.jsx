import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import Button from '../components/ui/Button.jsx'
import Card from '../components/ui/Card.jsx'
import ScreenTitle from '../components/ui/ScreenTitle.jsx'
import SectionTitle from '../components/ui/SectionTitle.jsx'
import Toggle from '../components/ui/Toggle.jsx'
import SharePopup from '../components/SharePopup.jsx'
import { clearBankConnection, isBankConnected } from '../data/bankConnection.js'
import { formatDate } from '../data/format.js'
import { getReport, refreshReport, saveReportSections } from '../data/api.js'

// Build the shareable sections from the report data.
function buildSections(report) {
  return [
    {
      id: 'months',
      label: 'Verified rent payments',
      value: `${report.monthsVerified} months`,
    },
    {
      id: 'onTime',
      label: 'Paid on time',
      value: `${report.onTimePayments} of ${report.totalPayments}`,
    },
    { id: 'income', label: 'Income stability', value: report.incomeStability },
    {
      id: 'rentToIncome',
      label: 'Rent compared to income',
      value: `${report.rentToIncomePercent}%`,
    },
  ]
}

export default function ReliabilityReport() {
  const [report, setReport] = useState(null)
  const [hiddenSections, setHiddenSections] = useState([])
  const [sharing, setSharing] = useState(false)
  const [refreshStatus, setRefreshStatus] = useState('idle')
  const navigate = useNavigate()
  const [bankConnected, setBankConnected] = useState(null)
  const [confirmingDisconnect, setConfirmingDisconnect] = useState(false)
  const [disconnectError, setDisconnectError] = useState('')
  const [sectionsError, setSectionsError] = useState('')

  // Load the report when the screen opens.
  useEffect(() => {
    isBankConnected()
      .then(connected => {
        setBankConnected(connected)
        if (connected) {
          return getReport().then(loaded => {
            setReport(loaded)
            // Switch off the sections the renter hid before, so a reload matches what's saved.
            setHiddenSections(
              buildSections(loaded)
                .map(section => section.id)
                .filter(id => !loaded.sections.includes(id)),
            )
          })
        }
      })
      .catch(() => setBankConnected(false))
  }, [])

  if (bankConnected === null) {
    return <p className="text-sm text-muted">Checking your bank connection…</p>
  }

  if (!bankConnected) {
    return <Navigate to="/connect-bank" replace />
  }

  // Wait until the report data is ready.
  if (!report) {
    return <p className="text-sm text-muted">Loading your report…</p>
  }

  const sections = buildSections(report)
  const shownSections = sections.filter(
    section => !hiddenSections.includes(section.id),
  )

    // Update the preview when a switch changes, and undo it if saving fails.
  const setSectionShown = async (sectionId, shown) => {
    const previousHiddenSections = hiddenSections
    const nextHiddenSections = shown
      ? hiddenSections.filter(id => id !== sectionId)
      : [...hiddenSections, sectionId]

    setHiddenSections(nextHiddenSections)
    setSectionsError('')

    const selectedSections = sections
      .filter(section => !nextHiddenSections.includes(section.id))
      .map(section => section.id)

    try {
      await saveReportSections(selectedSections)
    } catch {
      // Put the switch back, so the screen matches what landlords will see.
      setHiddenSections(previousHiddenSections)
      setSectionsError("Couldn't save your choice. Try again.")
    }
  }

  // Add the latest payments to the report and show the new verified date.
  const handleRefresh = async () => {
    setRefreshStatus('refreshing')
    try {
      const updatedReport = await refreshReport()
      // the back-end adds a month only once a month, so the same count means nothing new
      if (updatedReport.monthsVerified === report.monthsVerified) {
        setRefreshStatus('upToDate')
      } else {
        setRefreshStatus('idle')
      }
      setReport(updatedReport)
    } catch {
      setRefreshStatus('failed')
    }
  }

  // Clear the saved connection and return to Connect Bank.
  const handleDisconnect = async () => {
    setDisconnectError('')
    try {
      await clearBankConnection()
      navigate('/connect-bank')
    } catch {
      setDisconnectError("Couldn't disconnect your bank. Try again.")
    }
  }

  // Close the confirmation without changing anything.
  const cancelDisconnect = () => {
    setConfirmingDisconnect(false)
    setDisconnectError('')
  }

  return (
    <div>
      <ScreenTitle
        title="Your Reliability Report"
        subtitle="This is what a landlord sees when you share it."
      />

      {/* Show which bank account and date were verified, with a button to refresh it. */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <p className="inline-block border border-accent bg-accent-soft px-3 py-1.5 text-sm font-semibold text-accent">
          ✓ Verified with {report.bankName} on {formatDate(report.verifiedOn)}
        </p>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshStatus === 'refreshing'}
          className="text-sm font-semibold text-accent underline-offset-4 hover:underline disabled:opacity-40"
        >
          {refreshStatus === 'refreshing' ? 'Refreshing…' : 'Refresh report'}
        </button>
      </div>
      {refreshStatus === 'upToDate' && (
        <p className="-mt-2 mb-4 text-sm text-muted" role="status">
          Your report is already up to date.
        </p>
      )}
      {refreshStatus === 'failed' && (
        <p className="-mt-2 mb-4 text-sm text-negative" role="status">
          Couldn&apos;t refresh your report. Try again.
        </p>
      )}

      {/* Preview only the sections that are switched on. */}
      <Card>
        <p className="mb-2 text-lg font-semibold">{report.renterFirstName}</p>
        {shownSections.length === 0 ? (
          <p className="py-3 text-sm text-muted">
            Turn on at least one section to share your report.
          </p>
        ) : (
          <dl className="divide-y divide-line">
            {shownSections.map(section => (
              <div
                key={section.id}
                className="flex items-center justify-between py-3"
              >
                <dt className="text-sm text-muted">{section.label}</dt>
                <dd className="font-semibold">{section.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </Card>

      {/* Let the renter choose which sections to share. */}
      <div className="mt-8">
        <SectionTitle>Choose what to share</SectionTitle>
        <ul className="divide-y divide-line border-y border-line">
          {sections.map(section => {
            const shown = !hiddenSections.includes(section.id)

            return (
              <li
                key={section.id}
                className="flex items-center justify-between py-3"
              >
                <span
                  className={`text-sm ${shown ? 'text-ink' : 'text-muted'}`}
                >
                  {section.label}
                </span>
                <Toggle
                  checked={shown}
                  onChange={value => setSectionShown(section.id, value)}
                  label={`Share ${section.label}`}
                />
              </li>
            )
          })}
        </ul>
                {sectionsError && (
          <p className="mt-2 text-sm text-negative" role="alert">
            {sectionsError}
          </p>
        )}
      </div>

      {/* Keep sharing disabled when every section is hidden. */}
      <div className="mt-6 space-y-3">
        <Button
          onClick={() => setSharing(true)}
          disabled={shownSections.length === 0}
        >
          Share report
        </Button>
        <Button to="/share-links" variant="ghost">
          See active share links
        </Button>
        {/* Ask before disconnecting, because it turns off every share link. */}
        {confirmingDisconnect ? (
          <div className="space-y-3 border-t border-line pt-4">
            <p className="text-sm text-ink">
              Disconnect your bank? Your share links will stop working.
            </p>
            {disconnectError && (
              <p className="text-sm text-negative" role="alert">
                {disconnectError}
              </p>
            )}
            <Button onClick={handleDisconnect} variant="secondary">
              Disconnect
            </Button>
            <Button onClick={cancelDisconnect} variant="ghost">
              Cancel
            </Button>
          </div>
        ) : (
          <Button
            onClick={() => setConfirmingDisconnect(true)}
            variant="secondary"
          >
            Disconnect bank
          </Button>
        )}
      </div>

      {sharing && <SharePopup onClose={() => setSharing(false)} />}
    </div>
  )
}
