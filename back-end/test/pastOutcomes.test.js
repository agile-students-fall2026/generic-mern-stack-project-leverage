import { use, expect } from 'chai'
import { default as chaiHttp, request } from 'chai-http'
import app from '../app.js'
import { addAreas, getToken } from './helpers.js'

use(chaiHttp)

describe('past negotiations route', function () {
  // the first database request can take a few seconds while the app connects
  this.timeout(10000)

  // a new renter with two apartment checks of their own, so the tests don't depend on other data
  let token
  let firstCheckId
  let secondCheckId
  before(async () => {
    // the apartment checks need the real areas in the test database to find Astoria
    await addAreas()
    token = await getToken()
    const firstRes = await request
      .execute(app)
      .post('/apartment-checks')
      .set('Authorization', `JWT ${token}`)
      .send({
        address: '31-18 30th Ave, Apt 4B, Astoria',
        askingRent: 2650,
        bedrooms: 2,
        bathrooms: 1,
      })
    firstCheckId = firstRes.body.id
    const secondRes = await request
      .execute(app)
      .post('/apartment-checks')
      .set('Authorization', `JWT ${token}`)
      .send({
        address: '45-10 Broadway, Astoria',
        askingRent: 2600,
        bedrooms: 2,
        bathrooms: 1,
      })
    secondCheckId = secondRes.body.id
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
      .post(`/outcomes/${firstCheckId}`)
      .set('Authorization', `JWT ${token}`)
      .send({ outcome: 'rent-lowered', finalRent: 2400 })
    await request
      .execute(app)
      .post(`/outcomes/${secondCheckId}`)
      .set('Authorization', `JWT ${token}`)
      .send({ outcome: 'no-response' })

    const res = await request
      .execute(app)
      .get('/outcomes')
      .set('Authorization', `JWT ${token}`)
    expect(res).to.have.status(200)
    expect(res.body).to.have.length(2)
    expect(res.body[0].checkId).to.equal(secondCheckId)
    expect(res.body[1].checkId).to.equal(firstCheckId)
    expect(res.body[1].outcome).to.equal('rent-lowered')
    expect(res.body[1].finalRent).to.equal(2400)
    expect(res.body[1].address).to.equal('31-18 30th Ave, Apt 4B, Astoria')
    expect(res.body[1].askingRent).to.equal(2650)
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
