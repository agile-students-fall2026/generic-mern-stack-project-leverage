import { useState } from 'react'
import { useNavigate } from 'react-router'
import Button from './ui/Button.jsx'
import { addShareLink } from '../data/api.js'
import { copyText } from '../data/clipboard.js'

// Create a short ID for the new link.
// crypto.randomUUID only works on https or localhost, so use getRandomValues, which also works on plain http
function createLinkId() {
  const bytes = crypto.getRandomValues(new Uint8Array(6))
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
}

export default function SharePopup({ onClose }) {
  const navigate = useNavigate()
  const [linkName, setLinkName] = useState('')
  const [copyStatus, setCopyStatus] = useState('idle')
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState('')

  // Make a new link when the popup opens.
  const [link] = useState(() => {
    const id = createLinkId()

    return {
      id,
      url: `${window.location.origin}/r/${id}`,
      createdOn: new Date().toISOString().slice(0, 10),
      active: true,
    }
  })

  // Save the named link, then copy its URL.
    // Save the named link, then copy its URL.
  const copyLink = async () => {
    setSaveError('')
    setCopyStatus('idle')

    // Save the link once, so trying to copy again doesn't save it twice.
    if (!saved) {
      try {
        await addShareLink({ ...link, sharedWith: linkName.trim() })
        setSaved(true)
      } catch (err) {
        setSaveError(err.message || "Couldn't save your link. Try again.")
        return
      }
    }

    try {
      await navigator.clipboard.writeText(link.url)
      setCopyStatus('copied')
    } catch {
      setCopyStatus('failed')
    }
  }

  // Open the saved links screen.
  const goToShareLinks = () => {
    navigate('/share-links')
  }

  return (
        // The dark background covers the whole screen, so nothing behind the popup can be clicked.
    <div
      className="fixed inset-0 z-40 bg-ink/60"
      role="dialog"
      aria-modal="true"
      aria-label="Share your report"
    >
      <div className="absolute inset-x-0 bottom-0 z-50 mx-auto w-full max-w-md border-t border-line bg-white px-5 pt-6 pb-8 text-ink shadow-xl">
        <h2 className="text-xl font-semibold tracking-tight">
          Share your report
        </h2>
        <p className="mt-1 text-sm text-muted">
          Anyone with this private link can see the sections you chose. You can
          turn it off any time.
        </p>

        {/* Name the link before copying it. */}
        <label
          htmlFor="share-link-name"
          className="mt-5 block text-sm font-semibold"
        >
          Name this link
        </label>
        <input
          id="share-link-name"
          type="text"
          value={linkName}
          onChange={event => setLinkName(event.target.value)}
          maxLength={60}
          disabled={saved}
          placeholder="For example, Astoria application"
          className="mt-1 w-full border border-line bg-surface px-3 py-3 text-sm text-ink"
        />


        {/* Say why Copy link is greyed out. */}
        {!linkName.trim() && (
          <p className="mt-1 text-sm text-muted">
            Give this link a name first.
          </p>
        )}

        {/* Show the link so it can be copied manually too. */}
        <p className="mt-4 break-all border border-line bg-canvas px-3 py-3 font-mono text-sm select-all">
          {link.url}
        </p>

        {/* Confirm when the link has been copied. */}
        {copyStatus === 'copied' && (
          <p
            className="mt-3 border border-positive px-3 py-2 text-sm font-semibold text-positive"
            role="status"
          >
            ✓ Link copied. Paste it into your message to the landlord.
          </p>
        )}

                {/* Show the server's message when the link couldn't be saved. */}
        {saveError && (
          <p className="mt-3 text-sm text-negative" role="alert">
            {saveError}
          </p>
        )}

        {/* The link was saved, but copying is unavailable. */}
        {copyStatus === 'failed' && (
          <p className="mt-3 text-sm text-negative" role="status">
            Your link is saved, but it couldn&apos;t be copied automatically.
            Select the link above and copy it.
          </p>
        )}

                {/* Show the next action after the link is saved. */}
        <div className="mt-5 space-y-3">
          {saved ? (
            <Button onClick={goToShareLinks}>See active share links</Button>
          ) : (
            <Button onClick={copyLink} disabled={!linkName.trim()}>
              Copy link
            </Button>
          )}
          <Button onClick={onClose} variant="secondary">
            Close
          </Button>
        </div>
      </div>
    </div>
  )
}
