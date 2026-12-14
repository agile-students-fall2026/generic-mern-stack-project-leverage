import { use, expect } from 'chai'
import { default as chaiHttp, request } from 'chai-http'
import app from '../app.js'
import Comparable from '../models/Comparable.js'
import { addAreas, getToken } from './helpers.js'

use(chaiHttp)

describe('negotiation message route', function () {
  // the first database request can take a few seconds while the app connects
  this.timeout(10000)

  // a new renter with their own apartment check and report, so the tests don't depend on the seed
  let token
  let checkId
  before(async () => {
    // the apartment check needs the real areas in the test database to find Astoria
    await addAreas()
    token = await getToken()

    const checkRes = await request
      .execute(app)
      .post('/apartment-checks')
      .set('Authorization', `JWT ${token}`)
      .send({
        address: '31-18 30th Ave, Apt 4B, Astoria',
        askingRent: 2650,
        bedrooms: 3,
        bathrooms: 2,
      })
    checkId = checkRes.body.id

    // one comparable apartment in Astoria with 3 bedrooms and 2 bathrooms
    // (the seed data has no apartments this size in Astoria, so this is the only one)
    await Comparable.create({
      id: `cmp-${checkId}`,
      checkId,
      address: '28-40 33rd St',
      areaId: 'astoria',
      rent: 2425,
      bedrooms: 3,
      bathrooms: 2,
      distanceMiles: 0.3,
    })

    // connecting the demo bank creates the renter's Reliability Report
    await request
      .execute(app)
      .post('/bank-connection')
      .set('Authorization', `JWT ${token}`)
      .send({ connected: true })
  })

  // remove the comparable apartment this file added
  after(async () => {
    await Comparable.deleteMany({ checkId })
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

  // A rent within 5% of the local average gets the "looks fair" ending.
  it('POST /negotiation-message says a rent near the local average looks fair', async () => {
    const res = await request
      .execute(app)
      .post('/negotiation-message')
      .set('Authorization', `JWT ${token}`)
      .send({ checkId, proposedRent: 2400 })
    expect(res).to.have.status(200)
    expect(res.body.message).to.include('below the local average')
    expect(res.body.message).to.include('looks fair')
  })

  // A rent far below the local average is not called fair.
  it("POST /negotiation-message doesn't call a far-below-average rent fair", async () => {
    const res = await request
      .execute(app)
      .post('/negotiation-message')
      .set('Authorization', `JWT ${token}`)
      .send({ checkId, proposedRent: 1 })
    expect(res).to.have.status(200)
    expect(res.body.message).to.not.include('looks fair')
    expect(res.body.message).to.include('well below the local average')
  })

  // With exactly 1 comparable apartment, the wording is singular.
  it('POST /negotiation-message says 1 comparable apartment, not apartments', async () => {
    const res = await request
      .execute(app)
      .post('/negotiation-message')
      .set('Authorization', `JWT ${token}`)
      .send({ checkId, proposedRent: 2650 })
    expect(res).to.have.status(200)
    expect(res.body.message).to.include(
      'I found 1 comparable 3-bedroom apartment nearby.',
    )
    expect(res.body.message).to.not.include('apartments nearby.')
  })

  // A new check in the same area and size finds the same comparables as the Comparables screen.
  it('POST /negotiation-message counts comparables by area and size, not by check', async () => {
    const newCheckRes = await request
      .execute(app)
      .post('/apartment-checks')
      .set('Authorization', `JWT ${token}`)
      .send({
        address: '45-10 Broadway, Astoria',
        askingRent: 2600,
        bedrooms: 3,
        bathrooms: 2,
      })
    const res = await request
      .execute(app)
      .post('/negotiation-message')
      .set('Authorization', `JWT ${token}`)
      .send({ checkId: newCheckRes.body.id, proposedRent: 2600 })
    expect(res).to.have.status(200)
    expect(res.body.message).to.include(
      'I found 1 comparable 3-bedroom apartment nearby.',
    )
  })

  // With no comparable apartments, the message only uses the local average range.
  it('POST /negotiation-message leaves out comparables when there are none', async () => {
    // no comparable apartments in Astoria have 4 bedrooms and 3 bathrooms
    const newCheckRes = await request
      .execute(app)
      .post('/apartment-checks')
      .set('Authorization', `JWT ${token}`)
      .send({
        address: '45-10 Broadway, Astoria',
        askingRent: 2600,
        bedrooms: 4,
        bathrooms: 3,
      })
    const res = await request
      .execute(app)
      .post('/negotiation-message')
      .set('Authorization', `JWT ${token}`)
      .send({ checkId: newCheckRes.body.id, proposedRent: 2600 })
    expect(res).to.have.status(200)
    expect(res.body.message).to.not.include('comparable')
    expect(res.body.message).to.include('the local average is $2,450')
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

  // A negative proposed rent should say it must be more than 0.
  it('POST /negotiation-message rejects a negative proposed rent', async () => {
    const res = await request
      .execute(app)
      .post('/negotiation-message')
      .set('Authorization', `JWT ${token}`)
      .send({ checkId, proposedRent: -5 })
    expect(res).to.have.status(400)
    expect(res.body.error).to.equal('The proposed rent must be more than 0.')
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
