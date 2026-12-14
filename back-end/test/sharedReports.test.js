import { use, expect } from 'chai'
import { default as chaiHttp, request } from 'chai-http'
import app from '../app.js'
import LinkOpen from '../models/LinkOpen.js'
import ShareLink from '../models/ShareLink.js'
import { getToken } from './helpers.js'

use(chaiHttp)

// a random 12-character link id, since share link ids must be unique
const newLinkId = () => crypto.randomUUID().replaceAll('-', '').slice(0, 12)

describe('shared reports route', function () {
  // the first database request can take a few seconds while the app connects
  this.timeout(10000)

  let token
  let linkId

  // make a renter with a report and one share link
  before(async () => {
    token = await getToken()

    await request
      .execute(app)
      .post('/bank-connection')
      .set('Authorization', `JWT ${token}`)

    linkId = newLinkId()
    await request
      .execute(app)
      .post('/share-links')
      .set('Authorization', `JWT ${token}`)
      .send({
        id: linkId,
        url: `http://localhost:5173/r/${linkId}`,
        sharedWith: 'Test landlord',
      })
  })

  // an active link shows the shared sections, but never private fields
  it('GET /shared-reports/:linkId returns only the shared sections', async () => {
    const res = await request.execute(app).get(`/shared-reports/${linkId}`)

    expect(res).to.have.status(200)
    expect(res.body.id).to.equal(linkId)
    expect(res.body.linkActive).to.equal(true)
    expect(res.body.sharedSections).to.have.property('monthsVerified')
    expect(res.body).to.not.have.property('bankName')
  })

  // opening a link without logging in is saved with no landlord
  it('GET /shared-reports/:linkId saves the open and the last opened time', async () => {
    const opens = await LinkOpen.find({ linkId })
    expect(opens).to.have.length(1)
    expect(opens[0].landlord).to.be.null

    const res = await request
      .execute(app)
      .get('/share-links')
      .set('Authorization', `JWT ${token}`)
    expect(res.body[0].lastOpenedAt).to.be.a('string')
  })

  // a logged-in landlord is saved on the open
  it('GET /shared-reports/:linkId saves which landlord opened it', async () => {
    const landlordToken = await getToken('landlord')
    const me = await request
      .execute(app)
      .get('/auth/me')
      .set('Authorization', `JWT ${landlordToken}`)

    await request
      .execute(app)
      .get(`/shared-reports/${linkId}`)
      .set('Authorization', `JWT ${landlordToken}`)

    const open = await LinkOpen.findOne({ linkId, landlord: me.body.id })
    expect(open).to.not.be.null
  })

  // the renter gets one notification, not one for every open in the same hour
  it('GET /shared-reports/:linkId notifies the renter at most once an hour', async () => {
    const res = await request
      .execute(app)
      .get('/notifications')
      .set('Authorization', `JWT ${token}`)

    const opened = res.body.filter(item => item.kind === 'reportOpened')
    expect(opened).to.have.length(1)
    expect(opened[0].message).to.equal(
      'Test landlord opened your Reliability Report.',
    )
  })

  // a renter viewing their own link is not a landlord opening it
  it('GET /shared-reports/:linkId does not save the renter viewing their own link', async () => {
    const before = await LinkOpen.countDocuments({ linkId })

    await request
      .execute(app)
      .get(`/shared-reports/${linkId}`)
      .set('Authorization', `JWT ${token}`)

    expect(await LinkOpen.countDocuments({ linkId })).to.equal(before)
  })

  // a turned-off link sends no report data at all, and is not saved
  it('GET /shared-reports/:linkId sends no sections when the link is off', async () => {
    await request
      .execute(app)
      .post(`/share-links/${linkId}`)
      .set('Authorization', `JWT ${token}`)
      .send({ active: false })
    const before = await LinkOpen.countDocuments({ linkId })

    const res = await request.execute(app).get(`/shared-reports/${linkId}`)

    expect(res).to.have.status(200)
    expect(res.body.linkActive).to.equal(false)
    expect(res.body.sharedSections).to.deep.equal({})
    expect(await LinkOpen.countDocuments({ linkId })).to.equal(before)
  })

  it('GET /shared-reports with a wrong id returns 404', done => {
    request
      .execute(app)
      .get('/shared-reports/not-a-real-id')
      .end((err, res) => {
        expect(res).to.have.status(404)
        expect(res.body).to.have.property('error')
        done()
      })
  })
})

describe('shared reports route: more cases', function () {
  this.timeout(10000)

  // every link these tests make, so after() can delete them
  const createdLinkIds = []

  // makes a share link for a renter and returns its id
  const addLink = async renterToken => {
    const id = newLinkId()
    await request
      .execute(app)
      .post('/share-links')
      .set('Authorization', `JWT ${renterToken}`)
      .send({
        id,
        url: `http://localhost:5173/r/${id}`,
        sharedWith: 'Test landlord',
      })
    createdLinkIds.push(id)
    return id
  }

  // a renter who has connected their bank, so they have a report
  const renterWithReport = async () => {
    const renterToken = await getToken()
    await request
      .execute(app)
      .post('/bank-connection')
      .set('Authorization', `JWT ${renterToken}`)
    return renterToken
  }

  // delete only the links and opens these tests made
  after(async () => {
    await ShareLink.deleteMany({ id: { $in: createdLinkIds } })
    await LinkOpen.deleteMany({ linkId: { $in: createdLinkIds } })
  })

  it('GET /shared-reports/:linkId returns 404 when the renter has no report', async () => {
    const renterToken = await getToken()
    const id = await addLink(renterToken)

    const res = await request.execute(app).get(`/shared-reports/${id}`)

    expect(res).to.have.status(404)
    expect(res.body.error).to.equal('Report not found')
  })

  it('GET /shared-reports/:linkId sends only the sections the renter chose', async () => {
    const renterToken = await renterWithReport()
    await request
      .execute(app)
      .post('/report/sections')
      .set('Authorization', `JWT ${renterToken}`)
      .send({ sections: ['onTime'] })
    const id = await addLink(renterToken)

    const res = await request.execute(app).get(`/shared-reports/${id}`)

    expect(res).to.have.status(200)
    expect(res.body.sharedSections).to.deep.equal({
      onTimePayments: 25,
      totalPayments: 26,
    })
  })

  it('GET /shared-reports/:linkId sends no sections when the renter chose none', async () => {
    const renterToken = await renterWithReport()
    await request
      .execute(app)
      .post('/report/sections')
      .set('Authorization', `JWT ${renterToken}`)
      .send({ sections: [] })
    const id = await addLink(renterToken)

    const res = await request.execute(app).get(`/shared-reports/${id}`)

    expect(res.body.linkActive).to.equal(true)
    expect(res.body.sharedSections).to.deep.equal({})
  })

  it('GET /shared-reports/:linkId shows the report again when the link is turned back on', async () => {
    const renterToken = await renterWithReport()
    const id = await addLink(renterToken)
    for (const active of [false, true]) {
      await request
        .execute(app)
        .post(`/share-links/${id}`)
        .set('Authorization', `JWT ${renterToken}`)
        .send({ active })
    }

    const res = await request.execute(app).get(`/shared-reports/${id}`)

    expect(res.body.linkActive).to.equal(true)
    expect(res.body.sharedSections).to.have.property('monthsVerified')
  })

  it('GET /shared-reports/:linkId does not notify the renter when the link is off', async () => {
    const renterToken = await renterWithReport()
    const id = await addLink(renterToken)
    await request
      .execute(app)
      .post(`/share-links/${id}`)
      .set('Authorization', `JWT ${renterToken}`)
      .send({ active: false })

    await request.execute(app).get(`/shared-reports/${id}`)

    const res = await request
      .execute(app)
      .get('/notifications')
      .set('Authorization', `JWT ${renterToken}`)
    const opened = res.body.filter(item => item.kind === 'reportOpened')
    expect(opened).to.have.length(0)
  })
})