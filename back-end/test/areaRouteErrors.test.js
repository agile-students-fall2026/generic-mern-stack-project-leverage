import { use, expect } from 'chai'
import { default as chaiHttp, request } from 'chai-http'
import app from '../app.js'
import ApartmentCheck from '../models/ApartmentCheck.js'
import Area from '../models/Area.js'
import FollowedArea from '../models/FollowedArea.js'
import { addAreas, getToken } from './helpers.js'

use(chaiHttp)

// these tests use real areas like Astoria, so make sure they are in the test database
before(addAreas)

// makes one database call throw until the test puts it back,
// so a test can check what a route sends when the database fails
function breakDatabase(model, method) {
  const original = model[method]
  model[method] = () => {
    throw new Error('test database error')
  }
  return () => {
    model[method] = original
  }
}

describe('area routes when the database fails', function () {
  // the first database request can take a few seconds while the app connects
  this.timeout(10000)

  let token
  before(async () => {
    token = await getToken()
  })

  // the database call is put back after every test, even a failing one
  let restore = () => {}
  afterEach(() => restore())

  it('GET /areas returns 500', async () => {
    restore = breakDatabase(Area, 'find')
    const res = await request.execute(app).get('/areas')
    expect(res).to.have.status(500)
    expect(res.body.error).to.equal('Could not load the areas.')
  })

  it('GET /areas/:areaId returns 500', async () => {
    restore = breakDatabase(Area, 'findOne')
    const res = await request.execute(app).get('/areas/astoria')
    expect(res).to.have.status(500)
    expect(res.body.error).to.equal('Could not load the area.')
  })

  it('GET /areas/compare returns 500', async () => {
    restore = breakDatabase(Area, 'find')
    const res = await request
      .execute(app)
      .get('/areas/compare')
      .query({ first: 'astoria', second: 'williamsburg' })
    expect(res).to.have.status(500)
    expect(res.body.error).to.equal('Could not compare the areas.')
  })

  it('GET /comparables/:checkId returns 500', async () => {
    restore = breakDatabase(ApartmentCheck, 'findOne')
    const res = await request.execute(app).get('/comparables/chk-3')
    expect(res).to.have.status(500)
    expect(res.body.error).to.equal('Could not load the comparable apartments.')
  })

  it('GET /followed-areas returns 500', async () => {
    restore = breakDatabase(FollowedArea, 'find')
    const res = await request
      .execute(app)
      .get('/followed-areas')
      .set('Authorization', `JWT ${token}`)
    expect(res).to.have.status(500)
    expect(res.body.error).to.equal('Could not load your followed areas.')
  })

  it('POST /followed-areas returns 500', async () => {
    restore = breakDatabase(FollowedArea, 'updateOne')
    const res = await request
      .execute(app)
      .post('/followed-areas')
      .set('Authorization', `JWT ${token}`)
      .send({ areaId: 'astoria', following: true })
    expect(res).to.have.status(500)
    expect(res.body.error).to.equal('Could not save your followed areas.')
  })
})
