import { use, expect } from 'chai'
import { default as chaiHttp, request } from 'chai-http'
import app from '../app.js'
import { getToken } from './helpers.js'
import mongoose from 'mongoose'
import FollowedArea from '../models/FollowedArea.js'
import LinkOpen from '../models/LinkOpen.js'

use(chaiHttp)

describe('Profile routes', function () {
  // the first database request can take a few seconds while the app connects
  this.timeout(20000)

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

    it('rejects a name longer than 80 characters', async () => {
      const res = await request
        .execute(app)
        .post('/profile')
        .set('Authorization', `JWT ${token}`)
        .send({ name: 'a'.repeat(81), email: 'someone@example.com' })

      expect(res).to.have.status(400)
      expect(res.body.error).to.equal('Your name can be at most 80 characters.')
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

    it('saves a profile with an empty city', async () => {
      const email = `no-city-${Date.now()}@example.com`
      const res = await request
        .execute(app)
        .post('/profile')
        .set('Authorization', `JWT ${token}`)
        .send({ name: 'No City', email, city: '' })

      expect(res).to.have.status(200)
      expect(res.body).to.include({ name: 'No City', email, city: '' })
    })

    it('saves a profile when no city is sent', async () => {
      const email = `missing-city-${Date.now()}@example.com`
      const res = await request
        .execute(app)
        .post('/profile')
        .set('Authorization', `JWT ${token}`)
        .send({ name: 'Missing City', email })

      expect(res).to.have.status(200)
      expect(res.body).to.include({ name: 'Missing City', email, city: '' })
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
        'An account with this email already exists.'
      )
    })

    it('returns 401 without a token', async () => {
      const res = await request.execute(app).post('/profile').send({
        name: 'Test User',
        email: 'someone@example.com',
        city: 'Boston',
      })

      expect(res).to.have.status(401)
    })
  })
  describe('POST /profile/delete', () => {
    // signs up a new account to delete and returns its email, password and token
    const newAccount = async () => {
      const email = `delete-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2)}@example.com`
      const password = 'password123'
      const res = await request
        .execute(app)
        .post('/auth/signup')
        .send({ name: 'Delete Me', email, password, role: 'renter' })
      return { email, password, id: res.body.id, token: res.body.token }
    }

    it('deletes the account and its data, and the account can no longer log in', async () => {
      const account = await newAccount()

      // some data that belongs to this account
      await FollowedArea.create({ user: account.id, areaId: 'astoria' })

      // one of their links opened by a landlord, and a link they opened as a landlord
      await LinkOpen.create({ linkId: 'delete-test-1', renter: account.id })
      await LinkOpen.create({
        linkId: 'delete-test-2',
        renter: new mongoose.Types.ObjectId(),
        landlord: account.id,
      })

      const res = await request
        .execute(app)
        .post('/profile/delete')
        .set('Authorization', `JWT ${account.token}`)
        .send({ password: account.password })

      expect(res).to.have.status(200)
      expect(res.body.status).to.equal('Your account has been deleted.')

      // their data is gone
      expect(await FollowedArea.countDocuments({ user: account.id })).to.equal(
        0
      )

      expect(
        await LinkOpen.countDocuments({
          $or: [{ renter: account.id }, { landlord: account.id }],
        })
      ).to.equal(0)

      // they can't log in any more
      const login = await request
        .execute(app)
        .post('/auth/login')
        .send({ email: account.email, password: account.password })
      expect(login).to.have.status(401)

      // and their old token no longer works
      const me = await request
        .execute(app)
        .get('/auth/me')
        .set('Authorization', `JWT ${account.token}`)
      expect(me).to.have.status(401)
    })

    it('rejects a wrong password and keeps the account', async () => {
      const account = await newAccount()

      const res = await request
        .execute(app)
        .post('/profile/delete')
        .set('Authorization', `JWT ${account.token}`)
        .send({ password: 'wrongpass1' })

      expect(res).to.have.status(401)
      expect(res.body.error).to.equal('Incorrect password.')

      // the account still works
      const me = await request
        .execute(app)
        .get('/auth/me')
        .set('Authorization', `JWT ${account.token}`)
      expect(me).to.have.status(200)
    })

    it('rejects a request with no password', async () => {
      const res = await request
        .execute(app)
        .post('/profile/delete')
        .set('Authorization', `JWT ${token}`)
        .send({})

      expect(res).to.have.status(400)
      expect(res.body.error).to.equal('Please enter your password.')
    })

    it('returns 401 without a token', async () => {
      const res = await request
        .execute(app)
        .post('/profile/delete')
        .send({ password: 'password123' })

      expect(res).to.have.status(401)
    })
  })
})
