import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import Button from '../components/ui/Button.jsx'
import ScreenTitle from '../components/ui/ScreenTitle.jsx'
import TextField from '../components/ui/TextField.jsx'
import {
  clearToken,
  deleteAccount,
  getProfile,
  saveProfile,
} from '../data/api.js'

export default function Profile() {
  const [form, setForm] = useState(null)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [password, setPassword] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    // if the profile can't load (for example, not logged in), go to Log in
    getProfile()
      .then(setForm)
      .catch(() => navigate('/login'))
  }, [navigate])

  const updateField = event => {
    setForm({ ...form, [event.target.name]: event.target.value })
    setSaved(false)
  }

  const handleSubmit = async event => {
    event.preventDefault()
    setError('')

    try {
      await saveProfile(form)
      setSaved(true)
    } catch (err) {
      setError(err.message)
    }
  }

  const handleDelete = async event => {
    event.preventDefault()
    setDeleteError('')

    try {
      await deleteAccount(password)
      clearToken()
      navigate('/signup')
    } catch (err) {
      setDeleteError(err.message)
    }
  }

  const cancelDelete = () => {
    setConfirmingDelete(false)
    setPassword('')
    setDeleteError('')
  }

  if (!form) {
    return <p className="text-sm text-muted">Loading…</p>
  }

  return (
    <div>
      <ScreenTitle
        title="Profile"
        subtitle="Keep your account details up to date."
      />
      <form onSubmit={handleSubmit} className="space-y-4">
        <TextField
          label="Name"
          id="name"
          name="name"
          value={form.name}
          onChange={updateField}
          maxLength={80}
        />
        <TextField
          label="Email"
          id="email"
          name="email"
          type="email"
          value={form.email}
          onChange={updateField}
        />
        <TextField
          label="City (optional)"
          id="city"
          name="city"
          value={form.city}
          onChange={updateField}
        />
        {error && (
          <p className="text-sm text-negative" role="alert">
            {error}
          </p>
        )}
        <div className="pt-2">
          <Button type="submit">{saved ? 'Saved' : 'Save changes'}</Button>
        </div>
        {saved && (
          <p
            className="border border-positive bg-surface px-3 py-2 text-sm text-positive"
            role="status"
          >
            Your profile has been updated.
          </p>
        )}
      </form>

      <div className="mt-10 border-t border-line pt-6">
        {confirmingDelete ? (
          <form onSubmit={handleDelete} className="space-y-4">
            <p className="text-sm text-ink">
              This permanently deletes your account, your Reliability Report,
              your share links and everything else you've saved. Enter your
              password to confirm.
            </p>
            <TextField
              label="Password"
              id="delete-password"
              name="password"
              type="password"
              value={password}
              onChange={event => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
            {deleteError && (
              <p className="text-sm text-negative" role="alert">
                {deleteError}
              </p>
            )}
            <Button type="submit" disabled={!password}>
              Delete my account
            </Button>
            <Button variant="ghost" onClick={cancelDelete}>
              Cancel
            </Button>
          </form>
        ) : (
          <Button variant="secondary" onClick={() => setConfirmingDelete(true)}>
            Delete account
          </Button>
        )}
      </div>
    </div>
  )
}
