import { useState } from 'react'
import { useSearchParams } from 'react-router'
import Button from '../components/ui/Button.jsx'
import ScreenTitle from '../components/ui/ScreenTitle.jsx'
import TextField from '../components/ui/TextField.jsx'
import { resetPassword } from '../data/api.js'

const MIN_PASSWORD_LENGTH = 8

// the back-end's error for a reset link that is wrong, expired or already used
const INVALID_LINK_ERROR =
  'This reset link is not valid or has expired. Please request a new one.'

export default function ResetPassword() {
  // the token from the reset link
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''

  const [form, setForm] = useState({ password: '', confirm: '' })
  const [updated, setUpdated] = useState(false)
  const [error, setError] = useState('')
  // a link with no token can never work, so treat it as invalid straight away
  const [linkInvalid, setLinkInvalid] = useState(token === '')

  const updateField = event =>
    setForm({ ...form, [event.target.name]: event.target.value })

  const longEnough = form.password.length >= MIN_PASSWORD_LENGTH
  const matches = form.password === form.confirm
  const showMismatch = form.confirm !== '' && !matches

  const handleSubmit = async event => {
    event.preventDefault()
    setError('')

    try {
      await resetPassword({ ...form, token })
      setUpdated(true)
    } catch (err) {
      if (err.message === INVALID_LINK_ERROR) {
        setLinkInvalid(true)
      } else {
        setError(err.message)
      }
    }
  }

  if (updated) {
    return (
      <div className="px-5 py-10">
        <p className="mb-8 text-lg font-bold tracking-tight">Leverage</p>
        <ScreenTitle
          title="Password updated"
          subtitle="You can now log in with your new password."
        />
        <Button to="/login">Log in</Button>
      </div>
    )
  }

  // a way forward when the link can't be used: ask for a new link or log in
  if (linkInvalid) {
    return (
      <div className="px-5 py-10">
        <p className="mb-8 text-lg font-bold tracking-tight">Leverage</p>
        <ScreenTitle
          title="This reset link isn't valid"
          subtitle="It may have expired or already been used."
        />
        <div className="space-y-3">
          <Button to="/forgot-password">Request a new link</Button>
          <Button to="/login" variant="ghost">
            Log in
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="px-5 py-10">
      <p className="mb-8 text-lg font-bold tracking-tight">Leverage</p>
      <ScreenTitle
        title="Choose a new password"
        subtitle="Use at least 8 characters."
      />
      <form onSubmit={handleSubmit} className="space-y-4">
        <TextField
          label="New password"
          id="password"
          name="password"
          type="password"
          value={form.password}
          onChange={updateField}
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD_LENGTH}
        />
        <TextField
          label="Confirm new password"
          id="confirm"
          name="confirm"
          type="password"
          value={form.confirm}
          onChange={updateField}
          autoComplete="new-password"
          required
        />
        {showMismatch && (
          <p className="text-sm text-negative" role="alert">
            Passwords don&apos;t match.
          </p>
        )}
        {error && (
          <p className="text-sm text-negative" role="alert">
            {error}
          </p>
        )}
        <div className="pt-2">
          <Button type="submit" disabled={!longEnough || !matches}>
            Update password
          </Button>
        </div>
      </form>
    </div>
  )
}
