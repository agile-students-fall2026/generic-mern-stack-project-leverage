import { use, expect } from 'chai'
import { default as chaiHttp, request } from 'chai-http'
import app from '../app.js'
import { addAreas, getToken } from './helpers.js'

use(chaiHttp)

// the routes behind the Sprint 4 menu fixes: Compare areas in the renter Menu,
// and Profile in the landlord menu at /landlord/profile
describe('routes behind the menu fixes', function () {
  // the first database request can take a few seconds while the app connects
  this.timeout(20000)

  // Compare areas uses real areas like Astoria, so make sure they are in the test database
  // (inside the describe, so it gets the longer timeout while the database connects)
  before(addAreas)

  // gets the comparison of two areas, the same request the Compare areas screen sends
  function compare(first, second) {
    return request.execute(app).get('/areas/compare').query({ first, second })
  }

  describe('GET /areas/compare from the Menu', () => {
    // Two real areas should come back with their names and rent trend points.
    it('returns two real areas side by side', async () => {
      const res = await compare('astoria', 'bushwick')
      expect(res).to.have.status(200)
      expect(res.body.first.name).to.equal('Astoria')
      expect(res.body.second.name).to.equal('Bushwick')
      expect(res.body.first.points).to.be.an('array')
      expect(res.body.second.points).to.be.an('array')
    })

    // An area that doesn't exist should return 404.
    it('returns 404 for an unknown area', async () => {
      const res = await compare('astoria', 'nowhere')
      expect(res).to.have.status(404)
      expect(res.body.error).to.equal('No area with this ID')
    })
  })

  describe('Profile for a landlord', () => {
    // a new landlord for each test, so deleting the account doesn't affect the others
    let token
    beforeEach(async () => {
      token = await getToken('landlord')
    })

    // A landlord should see their own profile, without the password.
    it('GET /profile returns the landlord profile', async () => {
      const res = await request
        .execute(app)
        .get('/profile')
        .set('Authorization', `JWT ${token}`)
      expect(res).to.have.status(200)
      expect(res.body.name).to.equal('Test User')
      expect(res.body.email).to.match(/@example\.com$/)
      expect(res.body).to.not.have.property('password')
    })

    // Without a token, the route should return a 401.
    it('GET /profile without a token returns 401', async () => {
      const res = await request.execute(app).get('/profile')
      expect(res).to.have.status(401)
    })

    // Delete account on the landlord Profile screen should work with the right password.
    it('POST /profile/delete deletes a landlord account', async () => {
      const res = await request
        .execute(app)
        .post('/profile/delete')
        .set('Authorization', `JWT ${token}`)
        .send({ password: 'password123' })
      expect(res).to.have.status(200)

      // the deleted landlord's token no longer works
      const after = await request
        .execute(app)
        .get('/profile')
        .set('Authorization', `JWT ${token}`)
      expect(after).to.have.status(401)
    })

    // A wrong password should not delete the account.
    it('POST /profile/delete with a wrong password returns 401', async () => {
      const res = await request
        .execute(app)
        .post('/profile/delete')
        .set('Authorization', `JWT ${token}`)
        .send({ password: 'wrong-password' })
      expect(res).to.have.status(401)
      expect(res.body.error).to.equal('Incorrect password.')
    })
  })
})
