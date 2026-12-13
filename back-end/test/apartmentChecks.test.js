import { use, expect } from 'chai'
import { default as chaiHttp, request } from 'chai-http'
import app from '../app.js'
import { addAreas, getToken } from './helpers.js'

use(chaiHttp)

// these tests use real areas like Astoria, so make sure they are in the test database
before(addAreas)

// a valid apartment in Astoria, each test changes only what it needs
const astoriaApartment = {
  address: '45-10 Broadway, Astoria',
  askingRent: 2600,
  bedrooms: 2,
  bathrooms: 1,
}

describe('apartment check routes', () => {
  describe('GET /apartment-checks', function () {
    // the first database request can take a few seconds while the app connects
    this.timeout(10000)

    // a new user with two saved checks, so the tests never depend on the seed
    let token
    let firstCheck
    let secondCheck
    before(async () => {
      token = await getToken()

      const firstRes = await request
        .execute(app)
        .post('/apartment-checks')
        .set('Authorization', `JWT ${token}`)
        .send(astoriaApartment)
      firstCheck = firstRes.body

      const secondRes = await request
        .execute(app)
        .post('/apartment-checks')
        .set('Authorization', `JWT ${token}`)
        .send({ ...astoriaApartment, address: '88 Wilson Ave, NY 11237' })
      secondCheck = secondRes.body
    })

    it('returns only my checks, newest first', async () => {
      const res = await request
        .execute(app)
        .get('/apartment-checks')
        .set('Authorization', `JWT ${token}`)

      expect(res).to.have.status(200)
      expect(res.body).to.be.an('array').with.lengthOf(2)
      expect(res.body[0].id).to.equal(secondCheck.id)
      expect(res.body[1].id).to.equal(firstCheck.id)
    })

    it('returns no checks for a new user', async () => {
      const otherToken = await getToken()
      const res = await request
        .execute(app)
        .get('/apartment-checks')
        .set('Authorization', `JWT ${otherToken}`)

      expect(res).to.have.status(200)
      expect(res.body).to.be.an('array').with.lengthOf(0)
    })

    it('returns one of my checks by its id', async () => {
      const res = await request
        .execute(app)
        .get(`/apartment-checks/${secondCheck.id}`)
        .set('Authorization', `JWT ${token}`)

      expect(res).to.have.status(200)
      expect(res.body.id).to.equal(secondCheck.id)
      expect(res.body.areaId).to.equal('bushwick')
    })

    it('returns a 404 for an unknown id', async () => {
      const res = await request
        .execute(app)
        .get('/apartment-checks/nope')
        .set('Authorization', `JWT ${token}`)

      expect(res).to.have.status(404)
      expect(res.body.error).to.equal('Apartment check not found.')
    })

    it("returns a 404 for another user's check", async () => {
      const otherToken = await getToken()
      const res = await request
        .execute(app)
        .get(`/apartment-checks/${firstCheck.id}`)
        .set('Authorization', `JWT ${otherToken}`)

      expect(res).to.have.status(404)
    })

    it('returns 401 without a token', async () => {
      const res = await request.execute(app).get('/apartment-checks')

      expect(res).to.have.status(401)
    })
  })

  describe('POST /apartment-checks', function () {
    // the first database request can take a few seconds while the app connects
    this.timeout(10000)

    // a new user, so the saved checks never mix with other data
    let token
    before(async () => {
      token = await getToken()
    })
    it('returns the fair-price result for an apartment', done => {
      request
        .execute(app)
        .post('/apartment-checks')
        .set('Authorization', `JWT ${token}`)
        .send(astoriaApartment)
        .end((err, res) => {
          expect(err).to.be.null
          expect(res).to.have.status(200)
          expect(res.body.areaId).to.equal('astoria')
          expect(res.body.localAverage).to.equal(2450)
          expect(res.body.percentVsAverage).to.equal(6.1)
          expect(res.body.bedrooms).to.equal(2)
          expect(res.body.bathrooms).to.equal(1)
          done()
        })
    })

    it('finds the area from a zip code', done => {
      request
        .execute(app)
        .post('/apartment-checks')
        .set('Authorization', `JWT ${token}`)
        .send({ ...astoriaApartment, address: '88 Wilson Ave, NY 11237' })
        .end((err, res) => {
          expect(err).to.be.null
          expect(res).to.have.status(200)
          expect(res.body.areaId).to.equal('bushwick')
          done()
        })
    })

    it('accepts a studio (0 bedrooms)', done => {
      request
        .execute(app)
        .post('/apartment-checks')
        .set('Authorization', `JWT ${token}`)
        .send({ ...astoriaApartment, bedrooms: 0 })
        .end((err, res) => {
          expect(err).to.be.null
          expect(res).to.have.status(200)
          expect(res.body.bedrooms).to.equal(0)
          done()
        })
    })

    it('rejects a request with no asking rent', done => {
      request
        .execute(app)
        .post('/apartment-checks')
        .set('Authorization', `JWT ${token}`)
        .send({ ...astoriaApartment, askingRent: undefined })
        .end((err, res) => {
          expect(err).to.be.null
          expect(res).to.have.status(400)
          expect(res.body.error).to.equal(
            'Please enter the address and the asking rent.',
          )
          done()
        })
    })

    it('returns 403 when a landlord tries to save a check', async () => {
      const landlordToken = await getToken('landlord')
      const res = await request
        .execute(app)
        .post('/apartment-checks')
        .set('Authorization', `JWT ${landlordToken}`)
        .send(astoriaApartment)

      expect(res).to.have.status(403)
      expect(res.body.error).to.equal('Only renters can do this.')
    })

    it('rejects an address with no area name or zip code', done => {
      request
        .execute(app)
        .post('/apartment-checks')
        .set('Authorization', `JWT ${token}`)
        .send({ ...astoriaApartment, address: '123 Main St' })
        .end((err, res) => {
          expect(err).to.be.null
          expect(res).to.have.status(400)
          expect(res.body.error).to.include('We could not find that area')
          done()
        })
    })

    it('rejects missing bedrooms and bathrooms', done => {
      request
        .execute(app)
        .post('/apartment-checks')
        .set('Authorization', `JWT ${token}`)
        .send({ address: astoriaApartment.address, askingRent: 2600 })
        .end((err, res) => {
          expect(err).to.be.null
          expect(res).to.have.status(400)
          expect(res.body.error).to.equal(
            'Please choose the number of bedrooms and bathrooms.',
          )
          done()
        })
    })

    it('rejects bedrooms outside the form choices', done => {
      request
        .execute(app)
        .post('/apartment-checks')
        .set('Authorization', `JWT ${token}`)
        .send({ ...astoriaApartment, bedrooms: 7 })
        .end((err, res) => {
          expect(err).to.be.null
          expect(res).to.have.status(400)
          done()
        })
    })

    it('rejects bedrooms that are not a number', done => {
      request
        .execute(app)
        .post('/apartment-checks')
        .set('Authorization', `JWT ${token}`)
        .send({ ...astoriaApartment, bedrooms: 'two' })
        .end((err, res) => {
          expect(err).to.be.null
          expect(res).to.have.status(400)
          done()
        })
    })

    it('rejects 0 bathrooms', done => {
      request
        .execute(app)
        .post('/apartment-checks')
        .set('Authorization', `JWT ${token}`)
        .send({ ...astoriaApartment, bathrooms: 0 })
        .end((err, res) => {
          expect(err).to.be.null
          expect(res).to.have.status(400)
          done()
        })
    })
    it('rejects an address that is only spaces', done => {
      request
        .execute(app)
        .post('/apartment-checks')
        .set('Authorization', `JWT ${token}`)
        .send({ ...astoriaApartment, address: '   ' })
        .end((err, res) => {
          expect(err).to.be.null
          expect(res).to.have.status(400)
          expect(res.body.error).to.equal(
            'Please enter the address and the asking rent.',
          )
          done()
        })
    })

    it('rejects an asking rent below 0', done => {
      request
        .execute(app)
        .post('/apartment-checks')
        .set('Authorization', `JWT ${token}`)
        .send({ ...astoriaApartment, askingRent: -100 })
        .end((err, res) => {
          expect(err).to.be.null
          expect(res).to.have.status(400)
          expect(res.body.error).to.equal(
            'Please enter the address and the asking rent.',
          )
          done()
        })
    })
    it('rejects an asking rent under $100', done => {
      request
        .execute(app)
        .post('/apartment-checks')
        .set('Authorization', `JWT ${token}`)
        .send({ ...astoriaApartment, askingRent: 99 })
        .end((err, res) => {
          expect(err).to.be.null
          expect(res).to.have.status(400)
          expect(res.body.error).to.equal(
            'Please enter an asking rent between $100 and $50,000.',
          )
          done()
        })
    })

    it('rejects an asking rent over $50,000', done => {
      request
        .execute(app)
        .post('/apartment-checks')
        .set('Authorization', `JWT ${token}`)
        .send({ ...astoriaApartment, askingRent: 50001 })
        .end((err, res) => {
          expect(err).to.be.null
          expect(res).to.have.status(400)
          expect(res.body.error).to.equal(
            'Please enter an asking rent between $100 and $50,000.',
          )
          done()
        })
    })

    it('accepts the lowest asking rent ($100)', done => {
      request
        .execute(app)
        .post('/apartment-checks')
        .set('Authorization', `JWT ${token}`)
        .send({ ...astoriaApartment, askingRent: 100 })
        .end((err, res) => {
          expect(err).to.be.null
          expect(res).to.have.status(200)
          expect(res.body.askingRent).to.equal(100)
          done()
        })
    })

    it('accepts the highest asking rent ($50,000)', done => {
      request
        .execute(app)
        .post('/apartment-checks')
        .set('Authorization', `JWT ${token}`)
        .send({ ...astoriaApartment, askingRent: 50000 })
        .end((err, res) => {
          expect(err).to.be.null
          expect(res).to.have.status(200)
          expect(res.body.askingRent).to.equal(50000)
          done()
        })
    })

    it('rejects an address longer than 200 characters', done => {
      // still has Astoria in it, so only the length is wrong
      const longAddress = '45-10 Broadway, Astoria '.padEnd(201, 'x')
      request
        .execute(app)
        .post('/apartment-checks')
        .set('Authorization', `JWT ${token}`)
        .send({ ...astoriaApartment, address: longAddress })
        .end((err, res) => {
          expect(err).to.be.null
          expect(res).to.have.status(400)
          expect(res.body.error).to.equal(
            'Please keep the address to 200 characters or fewer.',
          )
          done()
        })
    })

    it('accepts an address of exactly 200 characters', done => {
      const longestAddress = '45-10 Broadway, Astoria '.padEnd(200, 'x')
      request
        .execute(app)
        .post('/apartment-checks')
        .set('Authorization', `JWT ${token}`)
        .send({ ...astoriaApartment, address: longestAddress })
        .end((err, res) => {
          expect(err).to.be.null
          expect(res).to.have.status(200)
          expect(res.body.address).to.equal(longestAddress)
          done()
        })
    })
    it('accepts an asking rent sent as text', done => {
      request
        .execute(app)
        .post('/apartment-checks')
        .set('Authorization', `JWT ${token}`)
        .send({ ...astoriaApartment, askingRent: '2600' })
        .end((err, res) => {
          expect(err).to.be.null
          expect(res).to.have.status(200)
          expect(res.body.askingRent).to.equal(2600)
          done()
        })
    })

    it('accepts the largest choices (4+ bedrooms, 3+ bathrooms)', done => {
      request
        .execute(app)
        .post('/apartment-checks')
        .set('Authorization', `JWT ${token}`)
        .send({ ...astoriaApartment, bedrooms: 4, bathrooms: 3 })
        .end((err, res) => {
          expect(err).to.be.null
          expect(res).to.have.status(200)
          expect(res.body.bedrooms).to.equal(4)
          expect(res.body.bathrooms).to.equal(3)
          done()
        })
    })
  })
})
