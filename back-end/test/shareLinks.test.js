import { use, expect } from 'chai'
import { default as chaiHttp, request } from 'chai-http'
import app from '../app.js'
import { getToken } from './helpers.js'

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
  let savedLink
  before(async () => {
    token = await getToken()

    // A link to rename and turn off in the tests below.
    savedLink = newLink()
    await request
      .execute(app)
      .post('/share-links')
      .set('Authorization', `JWT ${token}`)
      .send(savedLink)
  })

  // The GET route should return only this renter's links.
  it("GET /share-links returns the renter's links", async () => {
    const res = await request
      .execute(app)
      .get('/share-links')
      .set('Authorization', `JWT ${token}`)

    expect(res).to.have.status(200)
    expect(res.body.map(link => link.id)).to.deep.equal([savedLink.id])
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

  // Each link ID can only be used once.
  it('POST /share-links rejects a link ID that already exists', async () => {
    const res = await request
      .execute(app)
      .post('/share-links')
      .set('Authorization', `JWT ${token}`)
      .send(savedLink)

    expect(res).to.have.status(400)
    expect(res.body.error).to.equal('This link already exists.')
  })

  // The link ID must look like the ones the app makes.
  it('POST /share-links rejects an ID that is not valid', async () => {
    const res = await request
      .execute(app)
      .post('/share-links')
      .set('Authorization', `JWT ${token}`)
      .send({ ...newLink(), id: '../admin' })

    expect(res).to.have.status(400)
    expect(res.body.error).to.equal('The link ID is not valid.')
  })

  // Creating a link needs a logged-in renter.
  it('POST /share-links without a token returns 401', async () => {
    const res = await request.execute(app).post('/share-links').send(newLink())

    expect(res).to.have.status(401)
  })

  // The share links belong to a logged-in renter.
  it('GET /share-links without a token returns 401', async () => {
    const res = await request.execute(app).get('/share-links')

    expect(res).to.have.status(401)
  })

  // Renaming should save the new name.
  it('POST /share-links/:linkId renames a link', async () => {
    const res = await request
      .execute(app)
      .post(`/share-links/${savedLink.id}`)
      .set('Authorization', `JWT ${token}`)
      .send({ sharedWith: '  Updated test name  ' })

    expect(res).to.have.status(200)
    expect(res.body.sharedWith).to.equal('Updated test name')
  })

  // Turning a link off should stay saved.
  it('POST /share-links/:linkId turns a link off', async () => {
    const res = await request
      .execute(app)
      .post(`/share-links/${savedLink.id}`)
      .set('Authorization', `JWT ${token}`)
      .send({ active: false })

    expect(res).to.have.status(200)
    expect(res.body.active).to.equal(false)

    const getRes = await request
      .execute(app)
      .get('/share-links')
      .set('Authorization', `JWT ${token}`)

    const link = getRes.body.find(saved => saved.id === savedLink.id)
    expect(link.active).to.equal(false)
    expect(link.sharedWith).to.equal('Updated test name')
  })

  // An empty name is rejected.
  it('POST /share-links/:linkId rejects an empty name', async () => {
    const res = await request
      .execute(app)
      .post(`/share-links/${savedLink.id}`)
      .set('Authorization', `JWT ${token}`)
      .send({ sharedWith: '' })

    expect(res).to.have.status(400)
    expect(res.body.error).to.equal('The link name cannot be empty.')
  })

    // A new name has the same 60-character limit as a new link.
  it('POST /share-links/:linkId rejects a name longer than 60 characters', async () => {
    const res = await request
      .execute(app)
      .post(`/share-links/${savedLink.id}`)
      .set('Authorization', `JWT ${token}`)
      .send({ sharedWith: 'a'.repeat(61) })

    expect(res).to.have.status(400)
    expect(res.body.error).to.equal(
      'The link name must be 60 characters or fewer.',
    )
  })

  // Active must be true or false.
  it('POST /share-links/:linkId rejects an active value that is not true or false', async () => {
    const res = await request
      .execute(app)
      .post(`/share-links/${savedLink.id}`)
      .set('Authorization', `JWT ${token}`)
      .send({ active: 'off' })

    expect(res).to.have.status(400)
    expect(res.body.error).to.equal('Active status must be true or false.')
  })

  // A request with nothing to change is rejected.
  it('POST /share-links/:linkId rejects a request with no changes', async () => {
    const res = await request
      .execute(app)
      .post(`/share-links/${savedLink.id}`)
      .set('Authorization', `JWT ${token}`)
      .send({})

    expect(res).to.have.status(400)
    expect(res.body.error).to.equal(
      'Provide a name or active status to update.',
    )
  })

  // Updating an ID that is not in the list should return 404.
  it('returns 404 when updating an unknown link', async () => {
    const res = await request
      .execute(app)
      .post('/share-links/unknown-link')
      .set('Authorization', `JWT ${token}`)
      .send({ active: false })

    expect(res).to.have.status(404)
  })

  // Another renter cannot change this renter's link.
  it("returns 404 when updating another renter's link", async () => {
    const otherToken = await getToken()

    const res = await request
      .execute(app)
      .post(`/share-links/${savedLink.id}`)
      .set('Authorization', `JWT ${otherToken}`)
      .send({ active: true })

    expect(res).to.have.status(404)
  })

  // Changing a link needs a logged-in renter.
  it('POST /share-links/:linkId without a token returns 401', async () => {
    const res = await request
      .execute(app)
      .post(`/share-links/${savedLink.id}`)
      .send({ active: false })

    expect(res).to.have.status(401)
  })
})
