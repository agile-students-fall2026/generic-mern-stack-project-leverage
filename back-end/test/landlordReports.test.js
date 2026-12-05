import { use, expect } from 'chai'
import { default as chaiHttp, request } from 'chai-http'
import app from '../app.js'
import { getToken } from './helpers.js'

use(chaiHttp)

// a random 12-character link id, since share link ids must be unique
const newLinkId = () => crypto.randomUUID().replaceAll('-', '').slice(0, 12)

// make a renter with a report and a share link, and return the link id
const renterWithLink = async () => {
  const renterToken = await getToken()
  await request
    .execute(app)
    .post('/bank-connection')
    .set('Authorization', `JWT ${renterToken}`)

  const linkId = newLinkId()
  await request
    .execute(app)
    .post('/share-links')
    .set('Authorization', `JWT ${renterToken}`)
    .send({
      id: linkId,
      url: `http://localhost:5173/r/${linkId}`,
      sharedWith: 'Test landlord',
    })
  return linkId
}

// open a shared report link as the given landlord
const openLink = (linkId, landlordToken) =>
  request
    .execute(app)
    .get(`/shared-reports/${linkId}`)
    .set('Authorization', `JWT ${landlordToken}`)

describe('landlord reports route', function () {
  // the first database request can take a few seconds while the app connects
  this.timeout(10000)

  let landlordToken
  let firstLinkId
  let secondLinkId

  // a landlord who opens two renters' links, the first one twice
  before(async () => {
    landlordToken = await getToken('landlord')
    firstLinkId = await renterWithLink()
    secondLinkId = await renterWithLink()

    await openLink(firstLinkId, landlordToken)
    await openLink(firstLinkId, landlordToken)
    await openLink(secondLinkId, landlordToken)
  })

  it('GET /landlord/reports returns each opened report once, newest first', async () => {
    const res = await request
      .execute(app)
      .get('/landlord/reports')
      .set('Authorization', `JWT ${landlordToken}`)

    expect(res).to.have.status(200)
    expect(res.body.map(report => report.id)).to.deep.equal([
      secondLinkId,
      firstLinkId,
    ])
    expect(res.body[0]).to.include({ renterName: 'Test U.', isNew: true })
    expect(res.body[0].sharedOn).to.match(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('GET /landlord/reports is empty for a landlord who opened nothing', async () => {
    const otherToken = await getToken('landlord')

    const res = await request
      .execute(app)
      .get('/landlord/reports')
      .set('Authorization', `JWT ${otherToken}`)

    expect(res).to.have.status(200)
    expect(res.body).to.deep.equal([])
  })

  it('GET /landlord/reports returns 403 for a renter', async () => {
    const renterToken = await getToken()

    const res = await request
      .execute(app)
      .get('/landlord/reports')
      .set('Authorization', `JWT ${renterToken}`)

    expect(res).to.have.status(403)
  })

  it('GET /landlord/reports needs a token', async () => {
    const res = await request.execute(app).get('/landlord/reports')

    expect(res).to.have.status(401)
  })
})
