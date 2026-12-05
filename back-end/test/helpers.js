import { request } from 'chai-http'
import app from '../app.js'

// signs up a brand-new test user and returns their login token,
// for tests of routes that need a logged-in user (a renter unless you pass 'landlord')
export async function getToken(role = 'renter') {
  const email = `test-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2)}@example.com`
  const res = await request
    .execute(app)
    .post('/auth/signup')
    .send({ name: 'Test User', email, password: 'password123', role })
  return res.body.token
}
