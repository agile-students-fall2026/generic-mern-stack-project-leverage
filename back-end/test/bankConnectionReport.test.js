import { use, expect } from 'chai'
import { default as chaiHttp, request } from 'chai-http'
import app from '../app.js'

use(chaiHttp)

describe('bank connection routes', function () {
  // The first database request can take a few seconds while the app connects.
  this.timeout(10000)

  // Sign up a new renter, so these tests never depend on other data.
  let token
  before(async () => {
    const res = await request
      .execute(app)
      .post('/auth/signup')
      .send({
        name: 'Bank Test',
        email: `bank-${Date.now()}@example.com`,
        password: 'password123',
        role: 'renter',
      })
    token = res.body.token
  })

  // A new renter starts with no bank connected.
  it('GET /bank-connection returns not connected for a new renter', async () => {
    const res = await request
      .execute(app)
      .get('/bank-connection')
      .set('Authorization', `JWT ${token}`)

    expect(res).to.have.status(200)
    expect(res.body).to.deep.equal({ connected: false })
  })

  // Connecting should save the demo bank for this renter.
  it('POST /bank-connection connects the demo bank', async () => {
    const res = await request
      .execute(app)
      .post('/bank-connection')
      .set('Authorization', `JWT ${token}`)
      .send({})

    expect(res).to.have.status(200)
    expect(res.body).to.deep.equal({ connected: true })

    const getRes = await request
      .execute(app)
      .get('/bank-connection')
      .set('Authorization', `JWT ${token}`)

    expect(getRes.body).to.deep.equal({ connected: true, bankName: 'Chase' })
  })

  // Disconnecting should save the disconnected state.
  it('POST /bank-connection disconnects the bank', async () => {
    const res = await request
      .execute(app)
      .post('/bank-connection')
      .set('Authorization', `JWT ${token}`)
      .send({ connected: false })

    expect(res).to.have.status(200)
    expect(res.body).to.deep.equal({ connected: false })
  })

  // Only true or false is accepted.
  it('POST /bank-connection rejects a connected value that is not true or false', async () => {
    const res = await request
      .execute(app)
      .post('/bank-connection')
      .set('Authorization', `JWT ${token}`)
      .send({ connected: 'maybe' })

    expect(res).to.have.status(400)
    expect(res.body.error).to.equal('Connected must be true or false.')
  })

  // The bank connection belongs to a logged-in renter.
  it('GET /bank-connection without a token returns 401', async () => {
    const res = await request.execute(app).get('/bank-connection')

    expect(res).to.have.status(401)
  })
})

describe('report routes', () => {
  // The GET route should return the saved report data.
  it('GET /report returns the report', done => {
    request
      .execute(app)
      .get('/report')
      .end((err, res) => {
        expect(err).to.be.null
        expect(res).to.have.status(200)
        expect(res.body.renterFirstName).to.equal('Maya')
        expect(res.body.bankName).to.equal('Chase')
        done()
      })
  })

  // The sections route should return the renter's selected sections.
  it('POST /report/sections returns an array of sections', done => {
    const sections = ['months', 'onTime']

    request
      .execute(app)
      .post('/report/sections')
      .send({ sections })
      .end((err, res) => {
        expect(err).to.be.null
        expect(res).to.have.status(200)
        expect(res.body).to.deep.equal({ sections })
        done()
      })
  })

  // A non-array sections value should be rejected.
  it('POST /report/sections rejects an invalid sections value', done => {
    request
      .execute(app)
      .post('/report/sections')
      .send({ sections: 'months' })
      .end((err, res) => {
        expect(res).to.have.status(400)
        expect(res.body).to.have.property('error')
        done()
      })
  })
})