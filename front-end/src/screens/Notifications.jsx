import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import ScreenTitle from '../components/ui/ScreenTitle.jsx'
import SectionTitle from '../components/ui/SectionTitle.jsx'
import Toggle from '../components/ui/Toggle.jsx'
import {
  getNotifications,
  getNotificationSettings,
  markNotificationsRead,
  saveNotificationSettings,
} from '../data/api.js'
import { formatDate } from '../data/format.js'

// the kinds of notifications the renter can turn on or off
const notificationKinds = [
  { key: 'rentChanges', label: 'Rent changes in my areas' },
  { key: 'reportOpened', label: 'A landlord opens my report' },
  { key: 'leaseRenewal', label: 'Lease renewal reminders' },
]

export default function Notifications() {
  const navigate = useNavigate()
  const [notifications, setNotifications] = useState([])
  const [settings, setSettings] = useState(null)
  const [settingsError, setSettingsError] = useState('')

  useEffect(() => {
    getNotifications().then(setNotifications)
    getNotificationSettings().then(setSettings)
  }, [])

  // save the new choice, then reload the list so turned-off kinds are hidden
  const changeSetting = async (key, value) => {
    const newSettings = {
      rentChanges: settings.rentChanges,
      reportOpened: settings.reportOpened,
      leaseRenewal: settings.leaseRenewal,
    }
    newSettings[key] = value
    setSettingsError('')

    try {
      await saveNotificationSettings(newSettings)
      setSettings(newSettings)
      setNotifications(await getNotifications())
    } catch (err) {
      setSettingsError(err.message)
    }
  }
  // save it as read on the back-end first, so it stays read when the renter comes back
  const openNotification = async notification => {
    await markNotificationsRead(notification.id)
    navigate(notification.link)
  }

  const markAllRead = async () => {
    await markNotificationsRead()
    setNotifications(notifications.map(item => ({ ...item, read: true })))
  }

  const unreadCount = notifications.filter(
    notification => !notification.read,
  ).length

  return (
    <div>
      <ScreenTitle
        title="Notifications"
        subtitle={
          unreadCount > 0 ? `${unreadCount} unread` : 'You are all caught up.'
        }
      />
      {unreadCount > 0 && (
        <button
          type="button"
          onClick={markAllRead}
          className="mb-4 text-sm font-semibold text-accent hover:underline"
        >
          Mark all as read
        </button>
      )}
      <ul className="divide-y divide-line border-y border-line">
        {notifications.map(notification => (
          <li key={notification.id}>
            <button
              type="button"
              onClick={() => openNotification(notification)}
              className={`flex w-full gap-3 py-4 text-left transition hover:bg-canvas ${
                notification.read
                  ? ''
                  : 'border-l-4 border-accent bg-accent-soft pl-3'
              }`}
            >
              <div className="flex-1">
                <p
                  className={
                    notification.read ? 'text-ink' : 'font-semibold text-ink'
                  }
                >
                  {notification.title}
                </p>
                <p className="mt-0.5 text-sm text-muted">
                  {notification.message}
                </p>
              </div>
              <span className="shrink-0 pr-2 text-xs text-muted">
                {formatDate(notification.createdAt.slice(0, 10))}
              </span>
            </button>
          </li>
        ))}
      </ul>

      {settings && (
        <div className="mt-8">
          <SectionTitle>Notify me about</SectionTitle>
          <ul className="divide-y divide-line border-y border-line">
            {notificationKinds.map(kind => (
              <li
                key={kind.key}
                className="flex items-center justify-between py-3"
              >
                <span
                  className={`text-sm ${settings[kind.key] ? 'text-ink' : 'text-muted'}`}
                >
                  {kind.label}
                </span>
                <Toggle
                  checked={settings[kind.key]}
                  onChange={value => changeSetting(kind.key, value)}
                  label={`Notify me about ${kind.label}`}
                />
              </li>
            ))}
          </ul>
          {settingsError && (
            <p className="mt-2 text-sm text-negative" role="alert">
              {settingsError}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
