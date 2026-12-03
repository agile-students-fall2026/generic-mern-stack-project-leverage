import { use, expect } from 'chai'
import { default as chaiHttp, request } from 'chai-http'
import app from '../app.js'

use(chaiHttp)

// A new link the way the Share link popup sends it, with a random 12-character ID.
const newLink = () => {
  const id = crypto.randomUUID().replaceAll('-', '').slice(0, 12)
  return {
    id,
    url: `http://localhost:5173/r/${id}`,
    sharedWith: 'Test landlord',
  }
}

describe('share links routes', function () {
  // The first database request can take a few seconds while the app connects.
  this.timeout(10000)

  // Sign up a new renter, so these tests never depend on other data.
  let token
  before(async () => {
    const res = await request
      .execute(app)
      .post('/auth/signup')
      .send({
        name: 'Share Test',
        email: `share-${Date.now()}@example.com`,
        password: 'password123',
        role: 'renter',
      })
    token = res.body.token
  })

  // A new renter has no links yet.
  it('GET /share-links returns an empty list for a new renter', async () => {
    const res = await request
      .execute(app)
      .get('/share-links')
      .set('Authorization', `JWT ${token}`)

    expect(res).to.have.status(200)
    expect(res.body).to.deep.equal([])
  })

  // The POST route should save a new link and return it.
  it('POST /share-links creates a link', async () => {
    const link = newLink()

    const res = await request
      .execute(app)
      .post('/share-links')
      .set('Authorization', `JWT ${token}`)
      .send(link)

    expect(res).to.have.status(201)
    expect(res.body).to.include({ ...link, active: true })
    expect(res.body.createdOn).to.be.a('string')

    const getRes = await request
      .execute(app)
      .get('/share-links')
      .set('Authorization', `JWT ${token}`)

    expect(getRes.body.map(saved => saved.id)).to.include(link.id)
  })

  // A link must say who it is shared with.
  it('POST /share-links rejects an empty name', async () => {
    const res = await request
      .execute(app)
      .post('/share-links')
      .set('Authorization', `JWT ${token}`)
      .send({ ...newLink(), sharedWith: '   ' })

    expect(res).to.have.status(400)
    expect(res.body.error).to.equal(
      'Please enter who you are sharing this link with.',
    )
  })

  // Names longer than 60 characters are rejected.
  it('POST /share-links rejects a name longer than 60 characters', async () => {
    const res = await request
      .execute(app)
      .post('/share-links')
      .set('Authorization', `JWT ${token}`)
      .send({ ...newLink(), sharedWith: 'a'.repeat(61) })

    expect(res).to.have.status(400)
    expect(res.body.error).to.equal(
      'The link name must be 60 characters or fewer.',
    )
  })

  // The share links belong to a logged-in renter.
  it('GET /share-links without a token returns 401', async () => {
    const res = await request.execute(app).get('/share-links')

    expect(res).to.have.status(401)
  })

  // Renaming still uses the starting links until it moves to the database.
  it('POST /share-links/:linkId renames and deactivates a link', async () => {
    const res = await request
      .execute(app)
      .post('/share-links/rpt-104')
      .send({ sharedWith: 'Updated test name', active: false })

    expect(res).to.have.status(200)
    expect(res.body.sharedWith).to.equal('Updated test name')
    expect(res.body.active).to.equal(false)
  })

  // Updating an ID that is not in the list should return 404.
  it('returns 404 when updating an unknown link', async () => {
    const res = await request
      .execute(app)
      .post('/share-links/unknown-link')
      .send({ active: false })

    expect(res).to.have.status(404)
  })
})