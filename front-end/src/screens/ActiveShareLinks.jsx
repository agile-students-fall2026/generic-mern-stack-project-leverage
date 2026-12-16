import { useEffect, useState } from 'react'
import Button from '../components/ui/Button.jsx'
import ScreenTitle from '../components/ui/ScreenTitle.jsx'
import Toggle from '../components/ui/Toggle.jsx'
import { formatDate, formatTimestamp } from '../data/format.js'
import { getShareLinks, updateShareLink } from '../data/api.js'
import { copyText } from '../data/clipboard.js'

export default function ActiveShareLinks() {
  const [links, setLinks] = useState(null)
  const [copiedLinkId, setCopiedLinkId] = useState(null)

  // Load the saved links when the screen opens.
  useEffect(() => {
    getShareLinks()
      .then(setLinks)
      .catch(() => setLinks([]))
  }, [])

  // Save the switch, then show the on or off state the server saved.
  // Only the switch is updated here, so a name that is still being saved isn't overwritten.
  const setLinkActive = async (linkId, active) => {
    try {
      const updatedLink = await updateShareLink(linkId, { active })
      setLinks(currentLinks =>
        currentLinks.map(link =>
          link.id === linkId ? { ...link, active: updatedLink.active } : link,
        ),
      )
    } catch (error) {
      console.error('Could not update share link:', error)
    }
  }

  const setLinkName = (linkId, sharedWith) => {
    setLinks(currentLinks =>
      currentLinks.map(link =>
        link.id === linkId ? { ...link, sharedWith } : link,
      ),
    )
  }

  // Save the name, then show the name the server saved.
  // Only the name is updated here, so a switch that is still being saved isn't overwritten.
  const saveLinkName = async (linkId, sharedWith) => {
    const name = sharedWith.trim()
    if (!name) return

    try {
      const updatedLink = await updateShareLink(linkId, { sharedWith: name })
      setLinks(currentLinks =>
        currentLinks.map(link =>
          link.id === linkId
            ? { ...link, sharedWith: updatedLink.sharedWith }
            : link,
        ),
      )
    } catch (error) {
      console.error('Could not update share link:', error)
    }
  }

  // Copy one link and show "Copied" next to it.
  const copyLink = async link => {
    try {
      await navigator.clipboard.writeText(link.url)
      setCopiedLinkId(link.id)
    } catch (error) {
      console.error('Could not copy share link:', error)
    }
  }

  // Wait until the links have loaded.
  if (!links) {
    return <p className="text-sm text-muted">Loading your share links…</p>
  }

  // Show a way to share when there are no links yet.
  if (links.length === 0) {
    return (
      <div>
        <ScreenTitle title="Active share links" />
        <p className="mb-6 text-sm text-muted">
          You haven&apos;t shared your report yet.
        </p>
        <Button to="/report">Share report</Button>
      </div>
    )
  }

  // Count the links that are currently on.
  const activeCount = links.filter(link => link.active).length

  return (
    <div>
      {/* Show the number of active links. */}
      <ScreenTitle
        title="Active share links"
        subtitle={`${activeCount} of ${links.length} links on. Turn a link off and the landlord can no longer see your report.`}
      />
      <p className="mb-4 text-sm text-muted">
        Click a link name below to rename it.
      </p>

      {/* List each link with its details and switch. */}
      <ul className="space-y-3">
        {links.map(link => (
          <li
            key={link.id}
            className={`border border-line p-4 ${link.active ? 'bg-surface' : 'bg-canvas'}`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <input
                  type="text"
                  value={link.sharedWith ?? ''}
                  onChange={event => setLinkName(link.id, event.target.value)}
                  onBlur={() => saveLinkName(link.id, link.sharedWith ?? '')}
                  onKeyDown={event => {
                    // Pressing Enter saves the name, the same as clicking away.
                    if (event.key === 'Enter') event.currentTarget.blur()
                  }}
                  maxLength={60}
                  placeholder="Name this link"
                  aria-label={`Name for share link ${link.url}`}
                  className={`mb-1 w-full border-b border-line bg-transparent pb-1 font-semibold outline-none focus:border-accent ${
                    link.active ? 'text-ink' : 'text-muted'
                  }`}
                />
                <p className="truncate font-mono text-xs text-muted">
                  {link.url}
                </p>
                <p className="mt-1 text-xs text-muted">
                  Created {formatDate(link.createdOn)} ·{' '}
                  {link.lastOpenedAt
                    ? `Last opened ${formatTimestamp(link.lastOpenedAt)}`
                    : 'Not opened yet'}
                </p>
                <button
                  type="button"
                  onClick={() => copyLink(link)}
                  className="mt-2 text-xs font-semibold text-accent underline-offset-4 hover:underline"
                >
                  {copiedLinkId === link.id ? '✓ Copied' : 'Copy'}
                </button>
              </div>

              {/* Let the renter turn this link on or off. */}
              <div className="flex flex-col items-end gap-1">
                <Toggle
                  checked={link.active}
                  onChange={value => setLinkActive(link.id, value)}
                  label={`Share link ${link.url}`}
                />
                <span
                  className={`text-xs font-semibold ${link.active ? 'text-positive' : 'text-muted'}`}
                >
                  {link.active ? 'On' : 'Off'}
                </span>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
