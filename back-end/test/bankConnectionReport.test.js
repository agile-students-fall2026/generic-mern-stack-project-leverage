import { use, expect } from 'chai'
import { default as chaiHttp, request } from 'chai-http'
import app from '../app.js'
import Report, { REPORT_SECTIONS } from '../models/Report.js'
import BankConnection from '../models/BankConnection.js'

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

    expect(res).to.have.status(200)
    expect(res.body).to.deep.equal({ connected: true })

    const getRes = await request
      .execute(app)
      .get('/bank-connection')
      .set('Authorization', `JWT ${token}`)

    expect(getRes.body).to.deep.equal({ connected: true, bankName: 'Chase' })
  })

    // Connecting for the first time creates the renter's report.
  it('POST /bank-connection creates a report for the renter', async () => {
    const res = await request
      .execute(app)
      .get('/report')
      .set('Authorization', `JWT ${token}`)

    expect(res).to.have.status(200)
    expect(res.body.renterFirstName).to.equal('Bank')
    expect(res.body.bankName).to.equal('Chase')
    expect(res.body.verifiedOn).to.equal(new Date().toISOString().slice(0, 10))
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

describe('report routes', function () {
  // The first database request can take a few seconds while the app connects.
  this.timeout(10000)

  // Sign up a new renter and give them a report, so these tests never depend on the seed.
  let token
  before(async () => {
    const res = await request
      .execute(app)
      .post('/auth/signup')
      .send({
        name: 'Report Test',
        email: `report-${Date.now()}@example.com`,
        password: 'password123',
        role: 'renter',
      })
    token = res.body.token

    await Report.create({
      user: res.body.id,
      renterFirstName: 'Report',
      bankName: 'Chase',
      verifiedOn: '2026-10-28',
      monthsVerified: 26,
      onTimePayments: 25,
      totalPayments: 26,
      incomeStability: 'Stable',
      rentToIncomePercent: 31,
    })
  })

  // The GET route should return this renter's report.
  it("GET /report returns the logged-in renter's report", async () => {
    const res = await request
      .execute(app)
      .get('/report')
      .set('Authorization', `JWT ${token}`)

    expect(res).to.have.status(200)
    expect(res.body.renterFirstName).to.equal('Report')
    expect(res.body.bankName).to.equal('Chase')
    expect(res.body.sections).to.deep.equal(REPORT_SECTIONS)
  })

  // The sections route should save the renter's selected sections.
  it('POST /report/sections saves the selected sections', async () => {
    const sections = ['months', 'onTime']

    const res = await request
      .execute(app)
      .post('/report/sections')
      .set('Authorization', `JWT ${token}`)
      .send({ sections })

    expect(res).to.have.status(200)
    expect(res.body).to.deep.equal({ sections })

    const getRes = await request
      .execute(app)
      .get('/report')
      .set('Authorization', `JWT ${token}`)

    expect(getRes.body.sections).to.deep.equal(sections)
  })

  // A non-array sections value should be rejected.
  it('POST /report/sections rejects an invalid sections value', async () => {
    const res = await request
      .execute(app)
      .post('/report/sections')
      .set('Authorization', `JWT ${token}`)
      .send({ sections: 'months' })

    expect(res).to.have.status(400)
    expect(res.body.error).to.equal('Please provide the selected sections.')
  })

  // A section name the app doesn't know should be rejected.
  it('POST /report/sections rejects an unknown section', async () => {
    const res = await request
      .execute(app)
      .post('/report/sections')
      .set('Authorization', `JWT ${token}`)
      .send({ sections: ['months', 'password'] })

    expect(res).to.have.status(400)
    expect(res.body.error).to.equal('Please choose only known report sections.')
  })

  // The report belongs to a logged-in renter.
  it('GET /report without a token returns 401', async () => {
    const res = await request.execute(app).get('/report')

    expect(res).to.have.status(401)
  })
})

describe('report refresh route', function () {
  // The first database request can take a few seconds while the app connects.
  this.timeout(10000)

  // Sign up a renter and give them a report last verified on the given date.
  const renterWithReport = async ({ connected, verifiedOn }) => {
    const res = await request
      .execute(app)
      .post('/auth/signup')
      .send({
        name: 'Refresh Test',
        email: `refresh-${Date.now()}-${Math.random()}@example.com`,
        password: 'password123',
        role: 'renter',
      })

    await BankConnection.create({
      user: res.body.id,
      connected,
      bankName: connected ? 'Chase' : null,
    })
    await Report.create({
      user: res.body.id,
      renterFirstName: 'Refresh',
      bankName: 'Chase',
      verifiedOn,
      monthsVerified: 26,
      onTimePayments: 25,
      totalPayments: 26,
      incomeStability: 'Stable',
      rentToIncomePercent: 31,
    })

    return res.body.token
  }

  const today = new Date().toISOString().slice(0, 10)

  // A connected renter gets today's date and one more month of payments.
  it('POST /report/refresh updates the date and adds the latest month', async () => {
    const token = await renterWithReport({
      connected: true,
      verifiedOn: '2026-01-15',
    })

    const res = await request
      .execute(app)
      .post('/report/refresh')
      .set('Authorization', `JWT ${token}`)

    expect(res).to.have.status(200)
    expect(res.body.verifiedOn).to.equal(today)
    expect(res.body.monthsVerified).to.equal(27)
    expect(res.body.onTimePayments).to.equal(26)
    expect(res.body.totalPayments).to.equal(27)
  })

  // Refreshing twice in the same month does not count the month twice.
  it('POST /report/refresh does not add the same month twice', async () => {
    const token = await renterWithReport({ connected: true, verifiedOn: today })

    const res = await request
      .execute(app)
      .post('/report/refresh')
      .set('Authorization', `JWT ${token}`)

    expect(res).to.have.status(200)
    expect(res.body.monthsVerified).to.equal(26)
  })

  // A renter without a connected bank cannot refresh.
  it('POST /report/refresh returns 400 when the bank is not connected', async () => {
    const token = await renterWithReport({
      connected: false,
      verifiedOn: '2026-01-15',
    })

    const res = await request
      .execute(app)
      .post('/report/refresh')
      .set('Authorization', `JWT ${token}`)

    expect(res).to.have.status(400)
    expect(res.body.error).to.equal(
      'Connect your bank before refreshing your report.',
    )
  })

  // Refreshing needs a logged-in renter.
  it('POST /report/refresh without a token returns 401', async () => {
    const res = await request.execute(app).post('/report/refresh')

    expect(res).to.have.status(401)
  })
})