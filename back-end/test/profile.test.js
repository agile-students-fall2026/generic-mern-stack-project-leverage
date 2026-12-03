import { use, expect } from 'chai'
import { default as chaiHttp, request } from 'chai-http'
import app from '../app.js'
import { getToken } from './helpers.js'

use(chaiHttp)

describe('Profile routes', function () {
  // the first database request can take a few seconds while the app connects
  this.timeout(10000)

  let token

  // a new logged-in test user for this file
  before(async () => {
    token = await getToken()
  })

  describe('GET /profile', () => {
    it("returns the logged-in user's profile without the password", async () => {
      const res = await request
        .execute(app)
        .get('/profile')
        .set('Authorization', `JWT ${token}`)

      expect(res).to.have.status(200)
      expect(res).to.be.json
      expect(res.body).to.have.property('name', 'Test User')
      expect(res.body).to.have.property('email')
      expect(res.body).to.have.property('city')
      expect(res.body).to.not.have.property('password')
    })

    it('returns 401 without a token', async () => {
      const res = await request.execute(app).get('/profile')

      expect(res).to.have.status(401)
    })
  })

  describe('POST /profile', () => {
    it('saves the new name, email and city', async () => {
      const email = `updated-${Date.now()}@example.com`
      const res = await request
        .execute(app)
        .post('/profile')
        .set('Authorization', `JWT ${token}`)
        .send({ name: 'Updated Name', email, city: 'Boston' })

      expect(res).to.have.status(200)
      expect(res.body).to.include({
        name: 'Updated Name',
        email,
        city: 'Boston',
      })

      // loading the profile again shows the saved values
      const again = await request
        .execute(app)
        .get('/profile')
        .set('Authorization', `JWT ${token}`)

      expect(again.body).to.include({
        name: 'Updated Name',
        email,
        city: 'Boston',
      })
    })

    it('rejects an empty name', async () => {
      const res = await request
        .execute(app)
        .post('/profile')
        .set('Authorization', `JWT ${token}`)
        .send({ name: '', email: 'someone@example.com', city: 'Boston' })

      expect(res).to.have.status(400)
      expect(res.body.error).to.equal('Please enter your name.')
    })

    it('rejects an email that is not valid', async () => {
      const res = await request
        .execute(app)
        .post('/profile')
        .set('Authorization', `JWT ${token}`)
        .send({ name: 'Test User', email: 'not-an-email', city: 'Boston' })

      expect(res).to.have.status(400)
      expect(res.body.error).to.equal('Please enter a valid email address.')
    })

    it('rejects an empty city', async () => {
      const res = await request
        .execute(app)
        .post('/profile')
        .set('Authorization', `JWT ${token}`)
        .send({ name: 'Test User', email: 'someone@example.com', city: '' })

      expect(res).to.have.status(400)
      expect(res.body.error).to.equal('Please enter your city.')
    })

    it("rejects another account's email", async () => {
      // a second account whose email we try to take
      const otherEmail = `other-${Date.now()}@example.com`
      await request.execute(app).post('/auth/signup').send({
        name: 'Other User',
        email: otherEmail,
        password: 'password123',
        role: 'renter',
      })

      const res = await request
        .execute(app)
        .post('/profile')
        .set('Authorization', `JWT ${token}`)
        .send({ name: 'Test User', email: otherEmail, city: 'Boston' })

      expect(res).to.have.status(400)
      expect(res.body.error).to.equal(
        'An account with this email already exists.',
      )
    })

    it('returns 401 without a token', async () => {
      const res = await request
        .execute(app)
        .post('/profile')
        .send({
          name: 'Test User',
          email: 'someone@example.com',
          city: 'Boston',
        })

      expect(res).to.have.status(401)
    })
  })
})