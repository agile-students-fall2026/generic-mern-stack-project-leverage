import { use, expect } from 'chai'
import { default as chaiHttp, request } from 'chai-http'
import app from '../app.js'
import Report, { REPORT_SECTIONS } from '../models/Report.js'
import { getToken } from './helpers.js'

use(chaiHttp)

// Make a new renter and connect their bank, which creates their report.
const renterWithReport = async () => {
  const token = await getToken()
  await request
    .execute(app)
    .post('/bank-connection')
    .set('Authorization', `JWT ${token}`)
  return token
}

// Change the logged-in renter's saved report directly, to set up a test.
const updateReport = async (token, changes) => {
  const me = await request
    .execute(app)
    .get('/auth/me')
    .set('Authorization', `JWT ${token}`)
  await Report.updateOne({ user: me.body.id }, changes)
}

describe('report routes', function () {
  // The first database request can take a few seconds while the app connects.
  this.timeout(10000)

  let token
  before(async () => {
    token = await renterWithReport()
  })

  // The GET route should return this renter's report, with every section shared.
  it("GET /report returns the logged-in renter's report", async () => {
    const res = await request
      .execute(app)
      .get('/report')
      .set('Authorization', `JWT ${token}`)

    expect(res).to.have.status(200)
    expect(res.body.renterFirstName).to.equal('Test')
    expect(res.body.bankName).to.equal('Chase')
    expect(res.body.sections).to.deep.equal(REPORT_SECTIONS)
  })

  // A renter who never connected a bank has no report.
  it('GET /report returns 404 when the renter has no report', async () => {
    const newToken = await getToken()

    const res = await request
      .execute(app)
      .get('/report')
      .set('Authorization', `JWT ${newToken}`)

    expect(res).to.have.status(404)
    expect(res.body.error).to.equal('Report not found.')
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

  // Saving sections needs a report to save them on.
  it('POST /report/sections returns 404 when the renter has no report', async () => {
    const newToken = await getToken()

    const res = await request
      .execute(app)
      .post('/report/sections')
      .set('Authorization', `JWT ${newToken}`)
      .send({ sections: ['months'] })

    expect(res).to.have.status(404)
  })

  // The report belongs to a logged-in renter.
  it('GET /report without a token returns 401', async () => {
    const res = await request.execute(app).get('/report')

    expect(res).to.have.status(401)
  })

  it('POST /report/sections without a token returns 401', async () => {
    const res = await request
      .execute(app)
      .post('/report/sections')
      .send({ sections: ['months'] })

    expect(res).to.have.status(401)
  })
})

describe('report refresh route', function () {
  // The first database request can take a few seconds while the app connects.
  this.timeout(10000)

  const today = new Date().toISOString().slice(0, 10)

  // A connected renter gets today's date and one more month of payments.
  it('POST /report/refresh updates the date and adds the latest month', async () => {
    const token = await renterWithReport()
    await updateReport(token, {
      verifiedOn: '2026-01-15',
      monthsVerified: 26,
      onTimePayments: 25,
      totalPayments: 26,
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
    const token = await renterWithReport()
    await updateReport(token, { verifiedOn: today, monthsVerified: 26 })

    const res = await request
      .execute(app)
      .post('/report/refresh')
      .set('Authorization', `JWT ${token}`)

    expect(res).to.have.status(200)
    expect(res.body.monthsVerified).to.equal(26)
  })

  // A renter without a connected bank cannot refresh.
  it('POST /report/refresh returns 400 when the bank is not connected', async () => {
    const token = await renterWithReport()
    await request
      .execute(app)
      .post('/bank-connection')
      .set('Authorization', `JWT ${token}`)
      .send({ connected: false })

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
