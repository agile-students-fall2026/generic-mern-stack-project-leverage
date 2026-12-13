// Every screen loads its data through these functions. Nothing is hard-coded in components.
// They all call the Express back-end through request().

const SERVER_HOSTNAME = import.meta.env.VITE_SERVER_HOSTNAME

const TOKEN_KEY = 'leverage-token'

// the login token, kept in the browser like the professor's example
export function saveToken(token) {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY)
}

// true when a login token is saved in this browser
export function hasToken() {
  return Boolean(localStorage.getItem(TOKEN_KEY))
}

// Calls the Express back-end. Pass { method: 'POST', body: {...} } to send data.
export async function request(path, options = {}) {
  const settings = { method: options.method || 'GET', headers: {} }

  if (options.body) {
    settings.headers['Content-Type'] = 'application/json'
    settings.body = JSON.stringify(options.body)
  }

  const token = localStorage.getItem(TOKEN_KEY)
  if (token) {
    settings.headers.Authorization = `JWT ${token}`
  }

  const response = await fetch(`${SERVER_HOSTNAME}${path}`, settings)
  const data = await response.json().catch(() => ({}))
  // the saved token was rejected (it expired, or its account no longer exists):
  // forget it and go to Log in. Our own 401s, like a wrong password, send an
  // { error } message and are shown on the screen instead.
  if (response.status === 401 && token && !data.error) {
    clearToken()
    window.location.assign('/login')
  }

  if (!response.ok) {
    throw new Error(data.error || `Request to ${path} failed`)
  }

  return data
}

// search and popular are optional, e.g. getAreas({ popular: true }) or getAreas({ search: 'astoria' })
export function getAreas({ search, popular } = {}) {
  const params = new URLSearchParams()
  if (search) {
    params.set('search', search)
  }
  if (popular) {
    params.set('popular', 'true')
  }
  const query = params.toString()
  return request(query ? `/areas?${query}` : '/areas')
}

export async function getArea(areaId) {
  try {
    return await request(`/areas/${areaId}`)
  } catch {
    return null
  }
}

// two areas side by side, each with its rent trend points
export function compareAreas(first, second) {
  const params = new URLSearchParams({ first, second })
  return request(`/areas/compare?${params}`)
}

export async function getRentTrend(areaId) {
  try {
    return await request(`/rent-trends/${areaId}`)
  } catch {
    return null
  }
}

// the full area for each followed area, in the order they were followed
export function getFollowedAreas() {
  return request('/followed-areas')
}

export function getApartmentChecks() {
  return request('/apartment-checks')
}

export async function getApartmentCheck(checkId) {
  // the server sends an error when no check has this id, so return nothing instead
  try {
    return await request(`/apartment-checks/${checkId}`)
  } catch {
    return undefined
  }
}

export async function getLatestApartmentCheck() {
  const checks = await getApartmentChecks()
  return checks[0]
}

// sends a new apartment to the back-end and gets back its fair-price result
export function createApartmentCheck(apartment) {
  return request('/apartment-checks', { method: 'POST', body: apartment })
}

// apartments near a check with the same bedrooms and bathrooms, or an empty list for an unknown check
export async function getComparables(checkId) {
  try {
    return await request(`/comparables/${checkId}`)
  } catch {
    return []
  }
}

export function getReport() {
  return request('/report')
}

export function saveReportSections(sections) {
  return request('/report/sections', {
    method: 'POST',
    body: { sections },
  })
}
// adds the latest payments to the renter's report and returns the updated report
export function refreshReport() {
  return request('/report/refresh', { method: 'POST' })
}

export function getShareLinks() {
  return request('/share-links')
}

export function updateShareLink(linkId, changes) {
  return request(`/share-links/${linkId}`, {
    method: 'POST',
    body: changes,
  })
}

export function addShareLink(newLink) {
  return request('/share-links', {
    method: 'POST',
    body: newLink,
  })
}

export function getNotifications() {
  return request('/notifications')
}

// marks one notification as read, or all of them when no id is given
export function markNotificationsRead(notificationId) {
  return request('/notifications/read', {
    method: 'POST',
    body: { id: notificationId },
  })
}
// which kinds of notifications are on, all of them until the user saves a choice
export function getNotificationSettings() {
  return request('/notifications/settings')
}

export function saveNotificationSettings(settings) {
  return request('/notifications/settings', {
    method: 'POST',
    body: settings,
  })
}
export function getProfile() {
  return request('/profile')
}
export function getMe() {
  return request('/auth/me')
}
export function getReceivedReports() {
  return request('/landlord/reports')
}

export async function getSharedReport(reportId) {
  try {
    return await request(`/shared-reports/${reportId}`)
  } catch {
    return null
  }
}

export function signUp(account) {
  return request('/auth/signup', { method: 'POST', body: account })
}

export function logIn(credentials) {
  return request('/auth/login', { method: 'POST', body: credentials })
}

export function logOut() {
  return request('/auth/logout', { method: 'POST' })
}

export function forgotPassword(email) {
  return request('/auth/forgot-password', { method: 'POST', body: { email } })
}

export function resetPassword(passwords) {
  return request('/auth/reset-password', { method: 'POST', body: passwords })
}

export function getOutcome(checkId) {
  return request(`/outcomes/${checkId}`)
}

export function saveOutcome(checkId, outcome) {
  return request(`/outcomes/${checkId}`, { method: 'POST', body: outcome })
}

// all of the logged-in renter's outcomes, newest first
export function getOutcomes() {
  return request('/outcomes')
}

export function saveProfile(profile) {
  return request('/profile', { method: 'POST', body: profile })
}

export function deleteAccount(password) {
  return request('/profile/delete', { method: 'POST', body: { password } })
}

export function draftNegotiationMessage(form) {
  return request('/negotiation-message', { method: 'POST', body: form })
}
