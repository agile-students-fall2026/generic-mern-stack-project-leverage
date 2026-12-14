import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import Button from '../components/ui/Button.jsx'
import ScreenTitle from '../components/ui/ScreenTitle.jsx'
import TextField from '../components/ui/TextField.jsx'
import { logIn, saveToken } from '../data/api.js'

export default function LogIn() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')

  const updateField = event =>
    setForm({ ...form, [event.target.name]: event.target.value })

  const handleSubmit = async event => {
    event.preventDefault()
    setError('')

    // check empty fields here, so the app shows its own red message instead of the browser's pop-up
    if (!form.email.trim()) {
      setError('Please enter your email.')
      return
    }
    if (!form.password) {
      setError('Please enter your password.')
      return
    }

    try {
      const user = await logIn(form)
      saveToken(user.token)
      navigate(user.role === 'landlord' ? '/landlord' : '/')
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="px-5 py-10">
      <p className="mb-8 text-lg font-bold tracking-tight">Leverage</p>
      <ScreenTitle
        title="Welcome back"
        subtitle="Log in to see your checks, report and followed areas."
      />
      {/* noValidate turns off the browser's pop-ups; the app and the back-end check the fields instead */}
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <TextField
          label="Email"
          id="email"
          name="email"
          type="email"
          value={form.email}
          onChange={updateField}
          autoComplete="email"
          required
        />
        <TextField
          label="Password"
          id="password"
          name="password"
          type="password"
          value={form.password}
          onChange={updateField}
          autoComplete="current-password"
          required
        />
        <div className="text-right">
          <Link
            to="/forgot-password"
            className="text-sm font-semibold text-accent hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        {error && (
          <p className="text-sm text-negative" role="alert">
            {error}
          </p>
        )}
        <div className="pt-2">
          <Button type="submit">Log in</Button>
        </div>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        New to Leverage?{' '}
        <Link
          to="/signup"
          className="font-semibold text-accent hover:underline"
        >
          Create an account
        </Link>
      </p>
    </div>
  )
}
