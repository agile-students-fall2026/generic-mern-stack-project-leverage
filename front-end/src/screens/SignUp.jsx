import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import Button from '../components/ui/Button.jsx'
import ScreenTitle from '../components/ui/ScreenTitle.jsx'
import TextField from '../components/ui/TextField.jsx'
import RoleChoice from '../components/RoleChoice.jsx'
import { signUp, saveToken } from '../data/api.js'

export default function SignUp() {
  const navigate = useNavigate()
  const [role, setRole] = useState('renter')
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')

  const updateField = event =>
    setForm({ ...form, [event.target.name]: event.target.value })

  const handleSubmit = async event => {
    event.preventDefault()
    setError('')

    // check empty fields here, so the app shows its own red message instead of the browser's pop-up
    if (!form.name.trim()) {
      setError('Please enter your name.')
      return
    }
    if (!form.email.trim()) {
      setError('Please enter your email.')
      return
    }
    if (!form.password) {
      setError('Please enter a password.')
      return
    }

    try {
      const user = await signUp({ ...form, role })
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
        title="Create your account"
        subtitle="Check rents, build your Reliability Report and negotiate with evidence."
      />
      <RoleChoice role={role} onChange={setRole} />
      {/* noValidate turns off the browser's pop-ups; the app and the back-end check the fields instead */}
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <TextField
          label="Name"
          id="name"
          name="name"
          value={form.name}
          onChange={updateField}
          autoComplete="name"
          required
          maxLength={80}
        />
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
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={72}
        />
        {error && (
          <p className="text-sm text-negative" role="alert">
            {error}
          </p>
        )}
        <div className="pt-2">
          <Button type="submit">Create account</Button>
        </div>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-accent hover:underline">
          Log in
        </Link>
      </p>
    </div>
  )
}
