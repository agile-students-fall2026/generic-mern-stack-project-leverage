import { use, expect } from 'chai'
import { default as chaiHttp, request } from 'chai-http'
import app from '../app.js'
import { getToken } from './helpers.js'

use(chaiHttp)

describe('notification settings routes', function () {
  // the first database request can take a few seconds while the app connects
  this.timeout(10000)

  // a new user, so these tests start with no saved settings
  let token
  before(async () => {
    token = await getToken()
  })

  it('GET /notifications/settings has every kind on for a new user', async () => {
    const res = await request
      .execute(app)
      .get('/notifications/settings')
      .set('Authorization', `JWT ${token}`)

    expect(res).to.have.status(200)
    expect(res.body.rentChanges).to.equal(true)
    expect(res.body.reportOpened).to.equal(true)
    expect(res.body.leaseRenewal).to.equal(true)
  })

  it('POST /notifications/settings saves the settings', async () => {
    const res = await request
      .execute(app)
      .post('/notifications/settings')
      .set('Authorization', `JWT ${token}`)
      .send({ rentChanges: false, reportOpened: true, leaseRenewal: true })

    expect(res).to.have.status(200)
    expect(res.body.rentChanges).to.equal(false)

    // the saved settings come back from GET
    const getRes = await request
      .execute(app)
      .get('/notifications/settings')
      .set('Authorization', `JWT ${token}`)

    expect(getRes.body.rentChanges).to.equal(false)
    expect(getRes.body.reportOpened).to.equal(true)
  })

  it('POST /notifications/settings rejects a value that is not true or false', async () => {
    const res = await request
      .execute(app)
      .post('/notifications/settings')
      .set('Authorization', `JWT ${token}`)
      .send({ rentChanges: 'yes', reportOpened: true, leaseRenewal: true })

    expect(res).to.have.status(400)
    expect(res.body.error).to.equal('Please turn rent changes on or off.')
  })
  it('POST /notifications/settings rejects a missing value', async () => {
    const res = await request
      .execute(app)
      .post('/notifications/settings')
      .set('Authorization', `JWT ${token}`)
      .send({ rentChanges: true, reportOpened: true })

    expect(res).to.have.status(400)
    expect(res.body.error).to.equal('Please turn lease renewals on or off.')
  })
  it('GET /notifications/settings needs a login', async () => {
    const res = await request.execute(app).get('/notifications/settings')

    expect(res).to.have.status(401)
  })
})
