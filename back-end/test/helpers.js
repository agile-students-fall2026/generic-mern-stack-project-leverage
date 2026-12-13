import fs from 'fs'
import { request } from 'chai-http'
import app from '../app.js'
import Area from '../models/Area.js'

// the real NYC areas, for tests that need them in the test database
const areas = JSON.parse(
  fs.readFileSync(new URL('../data/areas.json', import.meta.url)),
)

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

// adds the real NYC areas to the test database, if they aren't there already
export async function addAreas() {
  // used as before(addAreas) it often runs first, while the app is still connecting to the
  // database, so give it longer than mocha's 2 seconds (this is mocha's hook, if there is one)
  if (this && this.timeout) {
    this.timeout(10000)
  }
  for (const area of areas) {
    await Area.updateOne({ id: area.id }, area, { upsert: true })
  }
}
