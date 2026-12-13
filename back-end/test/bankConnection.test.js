import { use, expect } from 'chai'
import { default as chaiHttp, request } from 'chai-http'
import app from '../app.js'
import { getToken } from './helpers.js'

use(chaiHttp)

describe('bank connection routes', function () {
  // The first database request can take a few seconds while the app connects.
  this.timeout(10000)

  // A new renter for these tests, so they never depend on the seed or other tests.
  let token
  before(async () => {
    token = await getToken()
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

  // Connecting with no body, as the app does, saves the demo bank.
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
    expect(res.body.renterFirstName).to.equal('Test')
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

    const getRes = await request
      .execute(app)
      .get('/bank-connection')
      .set('Authorization', `JWT ${token}`)

    expect(getRes.body).to.deep.equal({ connected: false })
  })

    // Disconnecting turns off every one of the renter's share links, so landlords can't keep seeing the report.
  it('POST /bank-connection turns off share links when disconnecting', async () => {
    const renterToken = await getToken()
    await request
      .execute(app)
      .post('/bank-connection')
      .set('Authorization', `JWT ${renterToken}`)

    const linkId = crypto.randomUUID().replaceAll('-', '').slice(0, 12)
    await request
      .execute(app)
      .post('/share-links')
      .set('Authorization', `JWT ${renterToken}`)
      .send({
        id: linkId,
        url: `http://localhost:5173/r/${linkId}`,
        sharedWith: 'Test landlord',
      })

    await request
      .execute(app)
      .post('/bank-connection')
      .set('Authorization', `JWT ${renterToken}`)
      .send({ connected: false })

    const linksRes = await request
      .execute(app)
      .get('/share-links')
      .set('Authorization', `JWT ${renterToken}`)
    expect(linksRes.body).to.have.lengthOf(1)
    expect(linksRes.body[0].active).to.equal(false)

    // A landlord opening the old link sees that it's off, with no report sections.
    const sharedRes = await request
      .execute(app)
      .get(`/shared-reports/${linkId}`)
    expect(sharedRes).to.have.status(200)
    expect(sharedRes.body.linkActive).to.equal(false)
    expect(sharedRes.body.sharedSections).to.deep.equal({})
  })

  // Connecting again doesn't turn old links back on; the renter does that on Active share links.
  it('POST /bank-connection leaves share links off when connecting again', async () => {
    const renterToken = await getToken()
    const linkId = crypto.randomUUID().replaceAll('-', '').slice(0, 12)
    await request
      .execute(app)
      .post('/share-links')
      .set('Authorization', `JWT ${renterToken}`)
      .send({
        id: linkId,
        url: `http://localhost:5173/r/${linkId}`,
        sharedWith: 'Test landlord',
      })

    await request
      .execute(app)
      .post('/bank-connection')
      .set('Authorization', `JWT ${renterToken}`)
      .send({ connected: false })
    await request
      .execute(app)
      .post('/bank-connection')
      .set('Authorization', `JWT ${renterToken}`)

    const linksRes = await request
      .execute(app)
      .get('/share-links')
      .set('Authorization', `JWT ${renterToken}`)
    expect(linksRes.body[0].active).to.equal(false)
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

  it('POST /bank-connection without a token returns 401', async () => {
    const res = await request.execute(app).post('/bank-connection')

    expect(res).to.have.status(401)
  })
})
