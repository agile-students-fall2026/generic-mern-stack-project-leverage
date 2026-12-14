import { use, expect } from 'chai'
import { default as chaiHttp, request } from 'chai-http'
import app from '../app.js'
import { addAreas, getToken } from './helpers.js'

use(chaiHttp)

describe('outcomes routes', function () {
  // the first database request can take a few seconds while the app connects
  this.timeout(10000)

  // a new renter with their own apartment check, so the tests don't depend on other data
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
        bedrooms: 2,
        bathrooms: 1,
      })
    checkId = checkRes.body.id
  })

  // A check with no saved outcome should return null.
  it('GET /outcomes/:checkId returns null when nothing is saved', async () => {
    const res = await request
      .execute(app)
      .get(`/outcomes/${checkId}`)
      .set('Authorization', `JWT ${token}`)
    expect(res).to.have.status(200)
    expect(res.body).to.be.null
  })

  // A valid outcome should be saved and come back with an updatedAt date.
  it('POST /outcomes/:checkId saves the outcome', async () => {
    const res = await request
      .execute(app)
      .post(`/outcomes/${checkId}`)
      .set('Authorization', `JWT ${token}`)
      .send({ outcome: 'rent-lowered', finalRent: 2500, note: 'Agreed' })
    expect(res).to.have.status(200)
    expect(res.body.outcome).to.equal('rent-lowered')
    expect(res.body.finalRent).to.equal(2500)
    expect(res.body.note).to.equal('Agreed')
    expect(res.body.updatedAt).to.be.a('string')
  })

  // The saved outcome should load again from the database.
  it('GET /outcomes/:checkId returns the saved outcome', async () => {
    const res = await request
      .execute(app)
      .get(`/outcomes/${checkId}`)
      .set('Authorization', `JWT ${token}`)
    expect(res).to.have.status(200)
    expect(res.body.outcome).to.equal('rent-lowered')
    expect(res.body.finalRent).to.equal(2500)
  })

  // Saving again for the same apartment should update it, not add another.
  it('POST /outcomes/:checkId updates an outcome that already exists', async () => {
    await request
      .execute(app)
      .post(`/outcomes/${checkId}`)
      .set('Authorization', `JWT ${token}`)
      .send({ outcome: 'no-response' })
    const res = await request
      .execute(app)
      .get(`/outcomes/${checkId}`)
      .set('Authorization', `JWT ${token}`)
    expect(res.body.outcome).to.equal('no-response')
    expect(res.body.finalRent).to.be.null
    expect(res.body.note).to.equal('')
  })

  // Another renter should not see this renter's outcome.
  it("GET /outcomes/:checkId doesn't show another renter's outcome", async () => {
    const otherToken = await getToken()
    const res = await request
      .execute(app)
      .get(`/outcomes/${checkId}`)
      .set('Authorization', `JWT ${otherToken}`)
    expect(res).to.have.status(200)
    expect(res.body).to.be.null
  })

  // An outcome that isn't one of the choices should return a 400.
  it('POST /outcomes/:checkId rejects an invalid outcome', async () => {
    const res = await request
      .execute(app)
      .post(`/outcomes/${checkId}`)
      .set('Authorization', `JWT ${token}`)
      .send({ outcome: 'banana' })
    expect(res).to.have.status(400)
    expect(res.body.error).to.equal('Please choose an outcome.')
  })

  // A final rent below $100 should return a 400.
  it('POST /outcomes/:checkId rejects a final rent below $100', async () => {
    const res = await request
      .execute(app)
      .post(`/outcomes/${checkId}`)
      .set('Authorization', `JWT ${token}`)
      .send({ outcome: 'rent-lowered', finalRent: 0 })
    expect(res).to.have.status(400)
    expect(res.body.error).to.equal(
      'The final rent must be between $100 and $50,000.',
    )
  })

  // A final rent above $50,000 should return a 400.
  it('POST /outcomes/:checkId rejects a final rent above $50,000', async () => {
    const res = await request
      .execute(app)
      .post(`/outcomes/${checkId}`)
      .set('Authorization', `JWT ${token}`)
      .send({ outcome: 'rent-lowered', finalRent: 50001 })
    expect(res).to.have.status(400)
    expect(res.body.error).to.equal(
      'The final rent must be between $100 and $50,000.',
    )
  })

  // "Rent lowered" with a final rent higher than the asking rent ($2,650) should return a 400.
  it('POST /outcomes/:checkId rejects a Rent lowered rent above the asking rent', async () => {
    const res = await request
      .execute(app)
      .post(`/outcomes/${checkId}`)
      .set('Authorization', `JWT ${token}`)
      .send({ outcome: 'rent-lowered', finalRent: 2800 })
    expect(res).to.have.status(400)
    expect(res.body.error).to.equal(
      'The final rent must be lower than the asking rent of $2,650.',
    )
  })

  // "Increase reduced" with a final rent equal to the asking rent should return a 400.
  it('POST /outcomes/:checkId rejects an Increase reduced rent equal to the asking rent', async () => {
    const res = await request
      .execute(app)
      .post(`/outcomes/${checkId}`)
      .set('Authorization', `JWT ${token}`)
      .send({ outcome: 'increase-reduced', finalRent: 2650 })
    expect(res).to.have.status(400)
    expect(res.body.error).to.equal(
      'The final rent must be lower than the asking rent of $2,650.',
    )
  })

  // "No response yet" has no final rent, so a final rent sent with it isn't saved.
  it('POST /outcomes/:checkId saves no final rent for No response yet', async () => {
    const res = await request
      .execute(app)
      .post(`/outcomes/${checkId}`)
      .set('Authorization', `JWT ${token}`)
      .send({ outcome: 'no-response', finalRent: 2400 })
    expect(res).to.have.status(200)
    expect(res.body.outcome).to.equal('no-response')
    expect(res.body.finalRent).to.be.null
  })

  // A note longer than 280 characters should return a 400.
  it('POST /outcomes/:checkId rejects a note longer than 280 characters', async () => {
    const res = await request
      .execute(app)
      .post(`/outcomes/${checkId}`)
      .set('Authorization', `JWT ${token}`)
      .send({ outcome: 'rent-lowered', note: 'a'.repeat(281) })
    expect(res).to.have.status(400)
    expect(res.body.error).to.equal('The note can be at most 280 characters.')
  })

  // Spaces around the note should be removed before it's saved.
  it('POST /outcomes/:checkId trims spaces around the note', async () => {
    const res = await request
      .execute(app)
      .post(`/outcomes/${checkId}`)
      .set('Authorization', `JWT ${token}`)
      .send({ outcome: 'rent-lowered', finalRent: 2450, note: '  Agreed  ' })
    expect(res).to.have.status(200)
    expect(res.body.note).to.equal('Agreed')
  })

  // An apartment check that doesn't exist should return a 404.
  it('POST /outcomes/:checkId returns 404 for an unknown check', async () => {
    const res = await request
      .execute(app)
      .post('/outcomes/chk-nope')
      .set('Authorization', `JWT ${token}`)
      .send({ outcome: 'no-response' })
    expect(res).to.have.status(404)
    expect(res.body.error).to.equal('Apartment check not found.')
  })

  // Another renter can't save an outcome for this renter's apartment check.
  it("POST /outcomes/:checkId returns 404 for another renter's check", async () => {
    const otherToken = await getToken()
    const res = await request
      .execute(app)
      .post(`/outcomes/${checkId}`)
      .set('Authorization', `JWT ${otherToken}`)
      .send({ outcome: 'no-response' })
    expect(res).to.have.status(404)
  })

  // Without a token, both routes should return a 401.
  it('GET /outcomes/:checkId without a token returns 401', async () => {
    const res = await request.execute(app).get(`/outcomes/${checkId}`)
    expect(res).to.have.status(401)
  })

  it('POST /outcomes/:checkId without a token returns 401', async () => {
    const res = await request
      .execute(app)
      .post(`/outcomes/${checkId}`)
      .send({ outcome: 'rent-lowered' })
    expect(res).to.have.status(401)
  })
})
