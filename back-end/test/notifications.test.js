import { use, expect } from 'chai'
import { default as chaiHttp, request } from 'chai-http'
import app from '../app.js'
import Notification from '../models/Notification.js'
import { getToken } from './helpers.js'

use(chaiHttp)

// a notification with a new id, so test runs never clash with each other
function makeNotification(userId, kind, createdAt) {
  return {
    id: `ntf-${crypto.randomUUID().slice(0, 8)}`,
    user: userId,
    kind: kind,
    title: 'Test notification',
    message: 'Something happened.',
    link: '/notifications',
    createdAt: createdAt,
  }
}

// these tests run in order, because marking as read changes the saved notifications
describe('notification routes', function () {
  // the first database request can take a few seconds while the app connects
  this.timeout(10000)

  // a new user with two notifications, so the tests never depend on the seed
  let token
  let rentNotification
  let reportNotification
  before(async () => {
    token = await getToken()
    const meRes = await request
      .execute(app)
      .get('/auth/me')
      .set('Authorization', `JWT ${token}`)

    rentNotification = await Notification.create(
      makeNotification(meRes.body.id, 'rentChanges', '2026-10-31T14:20:00Z'),
    )
    reportNotification = await Notification.create(
      makeNotification(meRes.body.id, 'reportOpened', '2026-10-30T18:05:00Z'),
    )
  })

  it('GET /notifications returns my notifications, newest first', async () => {
    const res = await request
      .execute(app)
      .get('/notifications')
      .set('Authorization', `JWT ${token}`)

    expect(res).to.have.status(200)
    expect(res.body).to.be.an('array').with.lengthOf(2)
    expect(res.body[0].id).to.equal(rentNotification.id)
    expect(res.body[0].read).to.equal(false)
    expect(res.body[1].id).to.equal(reportNotification.id)
  })

  it('GET /notifications leaves out kinds that are turned off', async () => {
    await request
      .execute(app)
      .post('/notifications/settings')
      .set('Authorization', `JWT ${token}`)
      .send({ rentChanges: false, reportOpened: true, leaseRenewal: true })

    const res = await request
      .execute(app)
      .get('/notifications')
      .set('Authorization', `JWT ${token}`)

    expect(res.body).to.have.lengthOf(1)
    expect(res.body[0].id).to.equal(reportNotification.id)

    // turn rent changes back on for the next tests
    await request
      .execute(app)
      .post('/notifications/settings')
      .set('Authorization', `JWT ${token}`)
      .send({ rentChanges: true, reportOpened: true, leaseRenewal: true })
  })

  it('POST /notifications/read marks one notification as read', async () => {
    const res = await request
      .execute(app)
      .post('/notifications/read')
      .set('Authorization', `JWT ${token}`)
      .send({ id: rentNotification.id })

    expect(res).to.have.status(200)
    expect(res.body.success).to.equal(true)

    // only that one changed, the other one is still unread
    const getRes = await request
      .execute(app)
      .get('/notifications')
      .set('Authorization', `JWT ${token}`)

    expect(getRes.body[0].read).to.equal(true)
    expect(getRes.body[1].read).to.equal(false)
  })

  it('POST /notifications/read returns a 404 for an unknown id', async () => {
    const res = await request
      .execute(app)
      .post('/notifications/read')
      .set('Authorization', `JWT ${token}`)
      .send({ id: 'nope' })

    expect(res).to.have.status(404)
    expect(res.body.error).to.equal('Notification not found.')
  })

  it("POST /notifications/read returns a 404 for another user's notification", async () => {
    const otherToken = await getToken()
    const res = await request
      .execute(app)
      .post('/notifications/read')
      .set('Authorization', `JWT ${otherToken}`)
      .send({ id: reportNotification.id })

    expect(res).to.have.status(404)
  })

  it('POST /notifications/read rejects an id that is not text', async () => {
    const res = await request
      .execute(app)
      .post('/notifications/read')
      .set('Authorization', `JWT ${token}`)
      .send({ id: 5 })

    expect(res).to.have.status(400)
    expect(res.body.error).to.equal('Please choose a notification.')
  })

  it('POST /notifications/read with no id marks all as read', async () => {
    const res = await request
      .execute(app)
      .post('/notifications/read')
      .set('Authorization', `JWT ${token}`)
      .send({})

    expect(res).to.have.status(200)

    const getRes = await request
      .execute(app)
      .get('/notifications')
      .set('Authorization', `JWT ${token}`)

    for (const notification of getRes.body) {
      expect(notification.read).to.equal(true)
    }
  })
  it('GET /notifications returns an empty list for a new user', async () => {
    const otherToken = await getToken()
    const res = await request
      .execute(app)
      .get('/notifications')
      .set('Authorization', `JWT ${otherToken}`)

    expect(res).to.have.status(200)
    expect(res.body).to.be.an('array').with.lengthOf(0)
  })
  it('GET /notifications returns 401 without a token', async () => {
    const res = await request.execute(app).get('/notifications')

    expect(res).to.have.status(401)
  })

  it('POST /notifications/read returns 401 without a token', async () => {
    const res = await request.execute(app).post('/notifications/read').send({})

    expect(res).to.have.status(401)
  })
})
