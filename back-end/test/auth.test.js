import { use, expect } from 'chai'
import { default as chaiHttp, request } from 'chai-http'
import app from '../app.js'
import User from '../models/User.js'

use(chaiHttp)

// a new email for every test, so tests never depend on each other or on old data
const uniqueEmail = () =>
  `test-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`

// signs up a new account and returns what was sent and the response
const signUp = async (changes = {}) => {
  const account = {
    name: 'Test User',
    email: uniqueEmail(),
    password: 'password123',
    role: 'renter',
    ...changes,
  }
  const res = await request.execute(app).post('/auth/signup').send(account)
  return { account, res }
}

// gives an account a reset token and returns the token
const giveResetToken = async (email, minutesLeft = 60) => {
  const token = `test-token-${Math.random().toString(36).slice(2)}`
  await User.updateOne(
    { email },
    {
      resetTokenHash: User.hashResetToken(token),
      resetTokenExpires: new Date(Date.now() + minutesLeft * 60 * 1000),
    },
  )
  return token
}

describe('Auth routes', function () {
  // the first database request can take a few seconds while the app connects
  this.timeout(10000)

  describe('POST /auth/signup', () => {
    it('saves a new user and returns a token without the password', async () => {
      const { account, res } = await signUp()

      expect(res).to.have.status(201)
      expect(res).to.be.json
      expect(res.body).to.include({
        name: account.name,
        email: account.email,
        role: 'renter',
      })
      expect(res.body).to.have.property('id')
      expect(res.body.token).to.be.a('string')
      expect(res.body).to.not.have.property('password')
    })

    it('accepts the landlord role', async () => {
      const { res } = await signUp({ role: 'landlord' })

      expect(res).to.have.status(201)
      expect(res.body.role).to.equal('landlord')
    })

    it('rejects an email that is already used', async () => {
      const { account } = await signUp()
      const res = await request.execute(app).post('/auth/signup').send(account)

      expect(res).to.have.status(400)
      expect(res).to.be.json
      expect(res.body.error).to.equal(
        'An account with this email already exists.',
      )
    })

    it('rejects a password shorter than 8 characters', async () => {
      const { res } = await signUp({ password: 'abc' })

      expect(res).to.have.status(400)
      expect(res.body.error).to.equal(
        'Your password must be at least 8 characters.',
      )
    })

    it('accepts a name of 80 characters', async () => {
      const { res } = await signUp({ name: 'a'.repeat(80) })

      expect(res).to.have.status(201)
    })

    it('rejects a name longer than 80 characters', async () => {
      const { res } = await signUp({ name: 'a'.repeat(81) })

      expect(res).to.have.status(400)
      expect(res.body.error).to.equal('Your name can be at most 80 characters.')
    })

    it('accepts a password of 72 characters', async () => {
      const { res } = await signUp({ password: 'a'.repeat(72) })

      expect(res).to.have.status(201)
    })

    it('rejects a password longer than 72 characters', async () => {
      const { res } = await signUp({ password: 'a'.repeat(73) })

      expect(res).to.have.status(400)
      expect(res.body.error).to.equal(
        'Your password can be at most 72 characters.',
      )
    })

    it('rejects an email that is not valid', async () => {
      const { res } = await signUp({ email: 'not-an-email' })

      expect(res).to.have.status(400)
      expect(res.body.error).to.equal('Please enter a valid email address.')
    })

    it('rejects a role that is not renter or landlord', async () => {
      const { res } = await signUp({ role: 'admin' })

      expect(res).to.have.status(400)
      expect(res.body.error).to.equal('Please choose renter or landlord.')
    })

    it('rejects a sign up with missing fields', async () => {
      const res = await request
        .execute(app)
        .post('/auth/signup')
        .send({ email: uniqueEmail() })

      expect(res).to.have.status(400)
      expect(res.body.error).to.equal(
        'Please fill in your name, email and password.',
      )
    })
  })

  describe('POST /auth/login', () => {
    it('logs in with the right email and password and returns a token', async () => {
      const { account } = await signUp()
      const res = await request
        .execute(app)
        .post('/auth/login')
        .send({ email: account.email, password: account.password })

      expect(res).to.have.status(200)
      expect(res).to.be.json
      expect(res.body).to.include({ name: account.name, email: account.email })
      expect(res.body.token).to.be.a('string')
      expect(res.body).to.not.have.property('password')
    })

    it('rejects a wrong password', async () => {
      const { account } = await signUp()
      const res = await request
        .execute(app)
        .post('/auth/login')
        .send({ email: account.email, password: 'wrongpass1' })

      expect(res).to.have.status(401)
      expect(res.body.error).to.equal('Incorrect email or password.')
    })

    it('rejects an email with no account', async () => {
      const res = await request
        .execute(app)
        .post('/auth/login')
        .send({ email: uniqueEmail(), password: 'password123' })

      expect(res).to.have.status(401)
      expect(res.body.error).to.equal('Incorrect email or password.')
    })
    it('rejects an email that is not valid', async () => {
      const res = await request
        .execute(app)
        .post('/auth/login')
        .send({ email: 'not-an-email', password: 'password123' })

      expect(res).to.have.status(400)
      expect(res.body.error).to.equal('Incorrect email or password.')
    })

    it('rejects a request with no password', async () => {
      const res = await request
        .execute(app)
        .post('/auth/login')
        .send({ email: 'someone@example.com' })

      expect(res).to.have.status(400)
      expect(res.body.error).to.equal('Incorrect email or password.')
    })
  })

  describe('POST /auth/logout', () => {
    it('confirms the user is logged out', async () => {
      const res = await request.execute(app).post('/auth/logout')

      expect(res).to.have.status(200)
      expect(res).to.be.json
      expect(res.body.status).to.equal('Logged out')
    })

    it('GET /auth/me returns 401 without a token', async () => {
      const res = await request.execute(app).get('/auth/me')

      expect(res).to.have.status(401)
    })

    it('GET /auth/me returns the logged-in user with a token', async () => {
      const { account, res: signUpRes } = await signUp()
      const res = await request
        .execute(app)
        .get('/auth/me')
        .set('Authorization', `JWT ${signUpRes.body.token}`)

      expect(res).to.have.status(200)
      expect(res.body).to.include({ name: account.name, email: account.email })
      expect(res.body).to.not.have.property('password')
    })
  })

  describe('POST /auth/forgot-password', () => {
    it('saves a reset token for an email with an account', async () => {
      const { account } = await signUp()

      const res = await request
        .execute(app)
        .post('/auth/forgot-password')
        .send({ email: account.email })

      expect(res).to.have.status(200)
      expect(res.body.status).to.equal(
        'If an account exists for this email, a reset link has been sent.',
      )
      const user = await User.findOne({ email: account.email })
      expect(user.resetTokenHash).to.be.a('string')
      expect(user.resetTokenExpires > new Date()).to.be.true
    })

    it('gives the same reply for an email with no account', async () => {
      const res = await request
        .execute(app)
        .post('/auth/forgot-password')
        .send({ email: 'nobody@example.com' })

      expect(res).to.have.status(200)
      expect(res.body.status).to.equal(
        'If an account exists for this email, a reset link has been sent.',
      )
    })

    it('rejects a request with no email', async () => {
      const res = await request
        .execute(app)
        .post('/auth/forgot-password')
        .send({})

      expect(res).to.have.status(400)
      expect(res.body.error).to.equal('Please enter your email.')
    })
  })

  describe('POST /auth/reset-password', () => {
    it('saves the new password, so the user can log in with it', async () => {
      const { account } = await signUp()
      const token = await giveResetToken(account.email)

      const res = await request
        .execute(app)
        .post('/auth/reset-password')
        .send({ token, password: 'newpass123', confirm: 'newpass123' })

      expect(res).to.have.status(200)
      expect(res.body.status).to.equal('Your password has been updated.')

      const login = await request
        .execute(app)
        .post('/auth/login')
        .send({ email: account.email, password: 'newpass123' })
      expect(login).to.have.status(200)
    })

    it('saves the new password hashed, not as plain text', async () => {
      const { account } = await signUp()
      const token = await giveResetToken(account.email)

      await request
        .execute(app)
        .post('/auth/reset-password')
        .send({ token, password: 'newpass123', confirm: 'newpass123' })

      const user = await User.findOne({ email: account.email })
      expect(user.password).to.not.equal('newpass123')
      expect(user.validPassword('newpass123')).to.be.true
    })

    it('only lets a reset link be used once', async () => {
      const { account } = await signUp()
      const token = await giveResetToken(account.email)
      const passwords = { token, password: 'newpass123', confirm: 'newpass123' }

      await request.execute(app).post('/auth/reset-password').send(passwords)
      const res = await request
        .execute(app)
        .post('/auth/reset-password')
        .send(passwords)

      expect(res).to.have.status(400)
    })

    it('rejects an expired reset link', async () => {
      const { account } = await signUp()
      const token = await giveResetToken(account.email, -1)

      const res = await request
        .execute(app)
        .post('/auth/reset-password')
        .send({ token, password: 'newpass123', confirm: 'newpass123' })

      expect(res).to.have.status(400)
      expect(res.body.error).to.equal(
        'This reset link is not valid or has expired. Please request a new one.',
      )
    })

    it('rejects a wrong or missing token', async () => {
      const res = await request
        .execute(app)
        .post('/auth/reset-password')
        .send({ password: 'newpass123', confirm: 'newpass123' })

      expect(res).to.have.status(400)
    })

    it('rejects a password shorter than 8 characters', async () => {
      const res = await request
        .execute(app)
        .post('/auth/reset-password')
        .send({ token: 'any', password: 'abc', confirm: 'abc' })

      expect(res).to.have.status(400)
      expect(res.body.error).to.equal(
        'Your password must be at least 8 characters.',
      )
    })

    it('rejects passwords that do not match', async () => {
      const res = await request
        .execute(app)
        .post('/auth/reset-password')
        .send({ token: 'any', password: 'newpass123', confirm: 'different1' })

      expect(res).to.have.status(400)
      expect(res.body.error).to.equal('The passwords do not match.')
    })

    it('rejects a new password longer than 72 characters', async () => {
      const long = 'a'.repeat(73)
      const res = await request
        .execute(app)
        .post('/auth/reset-password')
        .send({ token: 'any', password: long, confirm: long })

      expect(res).to.have.status(400)
      expect(res.body.error).to.equal(
        'Your password can be at most 72 characters.',
      )
    })

    // every account these tests make, so after() can delete them
    const resetEmails = []
    const resetAccount = async () => {
      const { account } = await signUp()
      resetEmails.push(account.email)
      return account
    }
    after(async () => {
      await User.deleteMany({ email: { $in: resetEmails } })
    })

    it('stops an older reset link working once a new one is requested', async () => {
      const account = await resetAccount()
      const oldToken = await giveResetToken(account.email)
      await request
        .execute(app)
        .post('/auth/forgot-password')
        .send({ email: account.email })

      const res = await request
        .execute(app)
        .post('/auth/reset-password')
        .send({
          token: oldToken,
          password: 'newpass123',
          confirm: 'newpass123',
        })

      expect(res).to.have.status(400)
      expect(res.body.error).to.equal(
        'This reset link is not valid or has expired. Please request a new one.',
      )
    })

    it('stops the old password working after a reset', async () => {
      const account = await resetAccount()
      const token = await giveResetToken(account.email)
      await request
        .execute(app)
        .post('/auth/reset-password')
        .send({ token, password: 'newpass123', confirm: 'newpass123' })

      const login = await request
        .execute(app)
        .post('/auth/login')
        .send({ email: account.email, password: 'password123' })

      expect(login).to.have.status(401)
    })

    it('only changes the password of the account the link belongs to', async () => {
      const first = await resetAccount()
      const second = await resetAccount()
      const token = await giveResetToken(first.email)
      await request
        .execute(app)
        .post('/auth/reset-password')
        .send({ token, password: 'newpass123', confirm: 'newpass123' })

      const login = await request
        .execute(app)
        .post('/auth/login')
        .send({ email: second.email, password: 'password123' })

      expect(login).to.have.status(200)
    })
  })
})
