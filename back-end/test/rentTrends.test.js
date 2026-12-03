import { use, expect } from 'chai'
import { default as chaiHttp, request } from 'chai-http'
import app from '../app.js'
import RentTrend from '../models/RentTrend.js'

use(chaiHttp)

describe('rent trends route', function () {
  // the first database request can take a few seconds while the app connects
  this.timeout(10000)

  // a test area of our own, so the test doesn't depend on the seed data
  const areaId = `test-area-${Date.now()}`

  before(async () => {
    await RentTrend.create({
      areaId,
      points: [
        { year: 2025, averageRent: 2380 },
        { year: 2026, averageRent: 2450 },
      ],
    })
  })

  after(async () => {
    await RentTrend.deleteOne({ areaId })
  })

  // A known area should return its rent trend points from the database.
  it('GET /rent-trends/:areaId returns the rent trend', done => {
    request
      .execute(app)
      .get(`/rent-trends/${areaId}`)
      .end((err, res) => {
        expect(err).to.be.null
        expect(res).to.have.status(200)
        expect(res).to.be.json
        expect(res.body.areaId).to.equal(areaId)
        expect(res.body.points).to.deep.equal([
          { year: 2025, averageRent: 2380 },
          { year: 2026, averageRent: 2450 },
        ])
        done()
      })
  })

  // An unknown area should return a 404 with an error message.
  it('GET /rent-trends/nowhere returns 404', done => {
    request
      .execute(app)
      .get('/rent-trends/nowhere')
      .end((err, res) => {
        expect(err).to.be.null
        expect(res).to.have.status(404)
        expect(res.body.error).to.equal('No rent trend for this area')
        done()
      })
  })
})
