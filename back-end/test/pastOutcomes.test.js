import { use, expect } from 'chai'
import { default as chaiHttp, request } from 'chai-http'
import app from '../app.js'
import { getToken } from './helpers.js'

use(chaiHttp)

describe('past negotiations route', function () {
  // the first database request can take a few seconds while the app connects
  this.timeout(10000)

  // a new renter for these tests, so they don't depend on other data
  let token
  before(async () => {
    token = await getToken()
  })

  // A new renter has no past negotiations yet.
  it('GET /outcomes returns an empty list for a new renter', async () => {
    const res = await request
      .execute(app)
      .get('/outcomes')
      .set('Authorization', `JWT ${token}`)
    expect(res).to.have.status(200)
    expect(res.body).to.be.an('array').that.is.empty
  })

  // Saved outcomes should all come back, the newest first.
  it('GET /outcomes lists saved outcomes, newest first', async () => {
    await request
      .execute(app)
      .post('/outcomes/chk-1')
      .set('Authorization', `JWT ${token}`)
      .send({ outcome: 'rent-lowered', finalRent: 2400 })
    await request
      .execute(app)
      .post('/outcomes/chk-2')
      .set('Authorization', `JWT ${token}`)
      .send({ outcome: 'no-response' })

    const res = await request
      .execute(app)
      .get('/outcomes')
      .set('Authorization', `JWT ${token}`)
    expect(res).to.have.status(200)
    expect(res.body).to.have.length(2)
    expect(res.body[0].checkId).to.equal('chk-2')
    expect(res.body[1].checkId).to.equal('chk-1')
    expect(res.body[1].outcome).to.equal('rent-lowered')
    expect(res.body[1].finalRent).to.equal(2400)
  })

  // Another renter should not see these outcomes.
  it("GET /outcomes doesn't show another renter's outcomes", async () => {
    const otherToken = await getToken()
    const res = await request
      .execute(app)
      .get('/outcomes')
      .set('Authorization', `JWT ${otherToken}`)
    expect(res).to.have.status(200)
    expect(res.body).to.be.an('array').that.is.empty
  })

  // The list needs a login.
  it('GET /outcomes without a token returns 401', async () => {
    const res = await request.execute(app).get('/outcomes')
    expect(res).to.have.status(401)
  })
})
