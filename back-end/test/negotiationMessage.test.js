import { use, expect } from 'chai'
import { default as chaiHttp, request } from 'chai-http'
import app from '../app.js'
import { getToken } from './helpers.js'

use(chaiHttp)

describe('negotiation message route', function () {
  // the first database request can take a few seconds while the app connects
  this.timeout(10000)

  // a new renter with their own apartment check and report, so the tests don't depend on the seed
  let token
  let checkId
  before(async () => {
    token = await getToken()

    const checkRes = await request
      .execute(app)
      .post('/apartment-checks')
      .set('Authorization', `JWT ${token}`)
      .send({
        address: '31-18 30th Ave, Apt 4B, Astoria',
        askingRent: 2650,
        bedrooms: 2,
        bathrooms: 1,
      })
    checkId = checkRes.body.id

    // connecting the demo bank creates the renter's Reliability Report
    await request
      .execute(app)
      .post('/bank-connection')
      .set('Authorization', `JWT ${token}`)
      .send({ connected: true })
  })

  // With the report included, the message mentions on-time payments.
  it('POST /negotiation-message includes the report when asked', async () => {
    const res = await request
      .execute(app)
      .post('/negotiation-message')
      .set('Authorization', `JWT ${token}`)
      .send({ checkId, proposedRent: 2650, includeReport: true })
    expect(res).to.have.status(200)
    expect(res.body.message).to.include('31-18 30th Ave, Apt 4B')
    expect(res.body.message).to.include('paid rent on time')
    expect(res.body.message).to.include('Would you consider $2,450')
  })

  // Without the report, the on-time sentence is left out.
  it('POST /negotiation-message leaves out the report when not asked', async () => {
    const res = await request
      .execute(app)
      .post('/negotiation-message')
      .set('Authorization', `JWT ${token}`)
      .send({ checkId, proposedRent: 2650, includeReport: false })
    expect(res).to.have.status(200)
    expect(res.body.message).to.not.include('paid rent on time')
  })

  // The message is signed with the logged-in renter's first name.
  it("POST /negotiation-message signs with the renter's first name", async () => {
    const res = await request
      .execute(app)
      .post('/negotiation-message')
      .set('Authorization', `JWT ${token}`)
      .send({ checkId, proposedRent: 2650 })
    expect(res).to.have.status(200)
    expect(res.body.message).to.include('Thank you,\nTest')
  })

  // A renewal mentions the increase from the current rent.
  it('POST /negotiation-message handles a renewal', async () => {
    const res = await request
      .execute(app)
      .post('/negotiation-message')
      .set('Authorization', `JWT ${token}`)
      .send({ checkId, currentRent: 2500, proposedRent: 2650 })
    expect(res).to.have.status(200)
    expect(res.body.message).to.include('renewal terms')
    expect(res.body.message).to.include('6% higher than my current')
  })

  // A lower proposed rent on a renewal is described as lower.
  it('POST /negotiation-message describes a lower renewal rent', async () => {
    const res = await request
      .execute(app)
      .post('/negotiation-message')
      .set('Authorization', `JWT ${token}`)
      .send({ checkId, currentRent: 2500, proposedRent: 2300 })
    expect(res).to.have.status(200)
    expect(res.body.message).to.include('8% lower than my current')
    expect(res.body.message).to.not.include('-8%')
  })

  // The same rent on a renewal is described as the same.
  it('POST /negotiation-message describes an unchanged renewal rent', async () => {
    const res = await request
      .execute(app)
      .post('/negotiation-message')
      .set('Authorization', `JWT ${token}`)
      .send({ checkId, currentRent: 2650, proposedRent: 2650 })
    expect(res).to.have.status(200)
    expect(res.body.message).to.include('is the same as my current')
  })

  // A rent at or below the local average gets the "looks fair" ending.
  it('POST /negotiation-message says a low rent looks fair', async () => {
    const res = await request
      .execute(app)
      .post('/negotiation-message')
      .set('Authorization', `JWT ${token}`)
      .send({ checkId, proposedRent: 2300 })
    expect(res).to.have.status(200)
    expect(res.body.message).to.include('below the local average')
    expect(res.body.message).to.include('looks fair')
  })

  // A missing proposed rent should return a 400.
  it('POST /negotiation-message rejects a missing proposed rent', async () => {
    const res = await request
      .execute(app)
      .post('/negotiation-message')
      .set('Authorization', `JWT ${token}`)
      .send({ checkId, proposedRent: '' })
    expect(res).to.have.status(400)
    expect(res.body.error).to.equal('Please enter the proposed rent.')
  })

  // A current rent of 0 or less should return a 400.
  it('POST /negotiation-message rejects a current rent that is not more than 0', async () => {
    const res = await request
      .execute(app)
      .post('/negotiation-message')
      .set('Authorization', `JWT ${token}`)
      .send({ checkId, currentRent: -5, proposedRent: 2650 })
    expect(res).to.have.status(400)
    expect(res.body.error).to.equal('The current rent must be more than $0.')
  })

  // An unknown check should return a 404.
  it('POST /negotiation-message returns 404 for an unknown check', async () => {
    const res = await request
      .execute(app)
      .post('/negotiation-message')
      .set('Authorization', `JWT ${token}`)
      .send({ checkId: 'nope', proposedRent: 2650 })
    expect(res).to.have.status(404)
    expect(res.body.error).to.equal('Apartment check not found.')
  })

  // Another renter can't draft a message from this renter's check.
  it("POST /negotiation-message returns 404 for another renter's check", async () => {
    const otherToken = await getToken()
    const res = await request
      .execute(app)
      .post('/negotiation-message')
      .set('Authorization', `JWT ${otherToken}`)
      .send({ checkId, proposedRent: 2650 })
    expect(res).to.have.status(404)
  })

  // The message needs a login.
  it('POST /negotiation-message without a token returns 401', async () => {
    const res = await request
      .execute(app)
      .post('/negotiation-message')
      .send({ checkId, proposedRent: 2650 })
    expect(res).to.have.status(401)
  })
})
