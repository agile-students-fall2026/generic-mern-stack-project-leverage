import { use, expect } from 'chai'
import { default as chaiHttp, request } from 'chai-http'
import app from '../app.js'
import FollowedArea from '../models/FollowedArea.js'
import { addAreas, getToken } from './helpers.js'

use(chaiHttp)

// these tests use real areas like Astoria, so make sure they are in the test database
before(addAreas)

// gets the followed areas of the user with this token
function getFollowed(token) {
  return request
    .execute(app)
    .get('/followed-areas')
    .set('Authorization', `JWT ${token}`)
}

// gets only the followed area IDs, so a test can check the list after a POST
async function followedIds(token) {
  const res = await getFollowed(token)
  return res.body.map(area => area.id)
}

// follows or unfollows an area for the user with this token
function setFollowing(token, areaId, following) {
  return request
    .execute(app)
    .post('/followed-areas')
    .set('Authorization', `JWT ${token}`)
    .send({ areaId, following })
}

describe('followed areas routes', function () {
  // the first database request can take a few seconds while the app connects
  this.timeout(10000)

  // a new user who follows three areas, so the tests don't depend on the seed
  let token
  before(async () => {
    token = await getToken()
    const me = await request
      .execute(app)
      .get('/auth/me')
      .set('Authorization', `JWT ${token}`)
    for (const areaId of ['harlem', 'astoria', 'bushwick']) {
      await FollowedArea.create({ user: me.body.id, areaId })
    }
  })

  // The full areas should come back in the order they were followed.
  it('GET /followed-areas returns the followed areas in order', async () => {
    const res = await getFollowed(token)
    expect(res).to.have.status(200)
    expect(res).to.be.json
    expect(res.body.map(area => area.id)).to.deep.equal([
      'harlem',
      'astoria',
      'bushwick',
    ])
    expect(res.body[0].name).to.equal('Harlem')
    expect(res.body[0].averageRent).to.be.a('number')
  })

  // Another user should not see this user's followed areas.
  it("GET /followed-areas doesn't show another user's areas", async () => {
    const res = await getFollowed(await getToken())
    expect(res).to.have.status(200)
    expect(res.body).to.deep.equal([])
  })

  // Without a token, the route should return a 401.
  it('GET /followed-areas without a token returns 401', async () => {
    const res = await request.execute(app).get('/followed-areas')
    expect(res).to.have.status(401)
  })

  // Following an area replies with what was sent and adds it to the end of the list.
  it('POST /followed-areas follows an area', async () => {
    const res = await setFollowing(token, 'williamsburg', true)
    expect(res).to.have.status(200)
    expect(res.body).to.deep.equal({ areaId: 'williamsburg', following: true })
    expect(await followedIds(token)).to.deep.equal([
      'harlem',
      'astoria',
      'bushwick',
      'williamsburg',
    ])
  })

  // Following an area that is already followed should not change the list.
  it('POST /followed-areas does not add an area twice', async () => {
    const res = await setFollowing(token, 'harlem', true)
    expect(res).to.have.status(200)
    expect(await followedIds(token)).to.deep.equal([
      'harlem',
      'astoria',
      'bushwick',
      'williamsburg',
    ])
  })

  // Another user unfollowing the same area should not change this user's list.
  it("POST /followed-areas doesn't change another user's areas", async () => {
    const res = await setFollowing(await getToken(), 'harlem', false)
    expect(res).to.have.status(200)
    expect(await followedIds(token)).to.include('harlem')
  })

  // Unfollowing an area removes it from the list.
  it('POST /followed-areas unfollows an area', async () => {
    const res = await setFollowing(token, 'williamsburg', false)
    expect(res).to.have.status(200)
    expect(res.body).to.deep.equal({ areaId: 'williamsburg', following: false })
    expect(await followedIds(token)).to.deep.equal([
      'harlem',
      'astoria',
      'bushwick',
    ])
  })

  // An area ID that does not exist should return 400.
  it('POST /followed-areas returns 400 for an unknown area', async () => {
    const res = await setFollowing(token, 'nowhere', true)
    expect(res).to.have.status(400)
    expect(res.body.error).to.equal('No area with this ID')
  })

  // following has to be true or false.
  it('POST /followed-areas returns 400 when following is not true or false', async () => {
    const res = await setFollowing(token, 'astoria', 'yes')
    expect(res).to.have.status(400)
    expect(res.body.error).to.equal('Please send following as true or false.')
  })

  // Without a token, nothing is saved and the route should return a 401.
  it('POST /followed-areas without a token returns 401', async () => {
    const res = await request
      .execute(app)
      .post('/followed-areas')
      .send({ areaId: 'astoria', following: true })
    expect(res).to.have.status(401)
  })
})
