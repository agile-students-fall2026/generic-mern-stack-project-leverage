import { use, expect } from 'chai'
import { default as chaiHttp, request } from 'chai-http'
import app from '../app.js'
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

  // a turned-off link sends no report data at all
  it('GET /shared-reports/:linkId sends no sections when the link is off', async () => {
    await request
      .execute(app)
      .post(`/share-links/${linkId}`)
      .set('Authorization', `JWT ${token}`)
      .send({ active: false })

    const res = await request.execute(app).get(`/shared-reports/${linkId}`)

    expect(res).to.have.status(200)
    expect(res.body.linkActive).to.equal(false)
    expect(res.body.sharedSections).to.deep.equal({})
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
