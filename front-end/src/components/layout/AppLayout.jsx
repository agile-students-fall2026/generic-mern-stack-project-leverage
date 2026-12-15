import { useCallback, useEffect, useState } from 'react'
import {
  Link,
  Navigate,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router'
import { clearToken, getMe, hasToken, logOut } from '../../data/api.js'

const menuItems = {
  renter: [
    { label: 'Home', to: '/' },
    { label: 'Check an apartment', to: '/check' },
    { label: 'Reliability Report', to: '/report' },
    { label: 'Followed areas', to: '/followed-areas' },
    { label: 'Negotiate', to: '/negotiate' },
    { label: 'Past negotiations', to: '/past-negotiations' },
    { label: 'Notifications', to: '/notifications' },
    { label: 'Profile', to: '/profile' },
    { label: 'Active share links', to: '/share-links' },
    { label: 'Explore areas', to: '/explore' },
    { label: 'Compare areas', to: '/compare' },
  ],
  landlord: [
    { label: 'Home', to: '/landlord' },
    { label: 'Received reports', to: '/landlord/reports' },
    { label: 'Profile', to: '/landlord/profile' },
  ],
}

const homePaths = { renter: '/', landlord: '/landlord' }

function BarRow({ homePath, buttonLabel, onButtonClick, dark, onBack }) {
  return (
    <div className="flex h-14 items-center justify-between px-5">
      <div className="flex items-center gap-3">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            // 44 by 44 pixels, so it's easy to tap on a phone
            className="-ml-3 flex h-11 w-11 items-center justify-center text-lg font-semibold text-ink"
          >
            ←
          </button>
        )}
        <Link
          to={homePath}
          className={`text-lg font-bold tracking-tight ${dark ? 'text-white' : 'text-ink'}`}
        >
          Leverage
        </Link>
      </div>
      <button
        type="button"
        onClick={onButtonClick}
        className={`border px-3 py-1.5 text-sm font-semibold ${dark ? 'border-white text-white' : 'border-ink text-ink'}`}
      >
        {buttonLabel}
      </button>
    </div>
  )
}

export default function AppLayout({ role }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = useCallback(() => setMenuOpen(false), [])
  const location = useLocation()
  const navigate = useNavigate()
  const [userRole, setUserRole] = useState(null)

  useEffect(() => {
    if (!hasToken()) return
    getMe()
      .then(user => setUserRole(user.role))
      // if the check fails, show the screen; the back-end still refuses the wrong role
      .catch(() => setUserRole(role))
  }, [role])

  // show the back button everywhere except the home screen
  const isHome = location.pathname === homePaths[role]

  // go to the previous screen, or home if the app was opened on this screen
  function goBack() {
    if (window.history.state && window.history.state.idx > 0) {
      navigate(-1)
    } else {
      navigate(homePaths[role])
    }
  }

  // Let Escape close the menu while it is open.
  useEffect(() => {
    if (!menuOpen) return

    const handleKeyDown = event => {
      if (event.key === 'Escape') {
        closeMenu()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [menuOpen, closeMenu])

  // only logged-in users can see the app's screens
  if (!hasToken()) {
    return <Navigate to="/login" replace />
  }
  // wait until we know the user's role
  if (!userRole) {
    return null
  }

  // a landlord on renter screens, or a renter on landlord screens, goes to their own home
  if (userRole !== role) {
    return <Navigate to={homePaths[userRole]} replace />
  }

  return (
    <>
      <header className="sticky top-0 z-10 border-b border-line bg-surface">
        <BarRow
          homePath={homePaths[role]}
          buttonLabel="Menu"
          onButtonClick={() => setMenuOpen(true)}
          onBack={isHome ? null : goBack}
        />
      </header>

      {menuOpen && (
        <div
          className="fixed inset-0 z-50 mx-auto flex max-w-md flex-col bg-ink"
          role="dialog"
          aria-label="Menu"
        >
          <BarRow
            homePath={homePaths[role]}
            buttonLabel="Close"
            onButtonClick={closeMenu}
            dark
          />
          <nav className="flex-1 overflow-y-auto px-5 pb-8">
            <ul className="divide-y divide-white/15 border-y border-white/15">
              {menuItems[role].map(item => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end
                    onClick={closeMenu}
                    className={({ isActive }) =>
                      `block py-4 text-lg ${isActive ? 'font-semibold text-white' : 'text-white/75 hover:text-white'}`
                    }
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
              <li>
                <Link
                  to="/login"
                  onClick={() => {
                    closeMenu()
                    clearToken()
                    logOut().catch(() => {})
                  }}
                  className="block py-4 text-lg text-white/75 hover:text-white"
                >
                  Log out
                </Link>
              </li>
            </ul>
          </nav>
        </div>
      )}

      <main className="px-5 py-6">
        <Outlet />
      </main>
    </>
  )
}
