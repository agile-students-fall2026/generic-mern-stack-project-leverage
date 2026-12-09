import { use, expect } from 'chai'
import { default as chaiHttp, request } from 'chai-http'
import mongoose from 'mongoose'
import app from '../app.js'
import ApartmentCheck from '../models/ApartmentCheck.js'
import Comparable from '../models/Comparable.js'

use(chaiHttp)

// a test apartment check and comparables of our own, so the tests don't depend on the seed data
const stamp = Date.now()
const checkId = `test-chk-${stamp}`
// comparables are found by area, so the tests use an area of their own
// and other comparables in the test database can't show up in the results
const areaId = `test-area-${stamp}`

// a 2 bed, 1 bath apartment check in the test area
function apartmentCheck(id, area) {
  return {
    id,
    user: new mongoose.Types.ObjectId(),
    address: '31-18 30th Ave, Astoria',
    areaId: area,
    askingRent: 2450,
    bedrooms: 2,
    bathrooms: 1,
    rangeLow: 2330,
    rangeHigh: 2570,
    localAverage: 2450,
    percentVsAverage: 0,
    checkedOn: '2026-12-05',
  }
}
const testCheck = apartmentCheck(checkId, areaId)
// a brand-new check in the same area, with no comparables saved under its own ID
const newCheck = apartmentCheck(`test-chk-new-${stamp}`, areaId)
// a check in a different area, which shouldn't get the test area's comparables
const otherAreaCheck = apartmentCheck(
  `test-chk-other-${stamp}`,
  `test-area-other-${stamp}`,
)
const testChecks = [testCheck, newCheck, otherAreaCheck]

// two comparables the same size as the check, and one with a different number of bedrooms
function comparable(n, bedrooms) {
  return {
    id: `test-cmp-${n}-${stamp}`,
    checkId,
    address: `${n} Test St`,
    areaId,
    rent: 2400 + n,
    bedrooms,
    bathrooms: 1,
    distanceMiles: n / 10,
    imageUrl: `https://picsum.photos/seed/test-${n}/400/300`,
  }
}
const testComparables = [comparable(1, 2), comparable(2, 2), comparable(3, 1)]

describe('comparables routes', function () {
  // the first database request can take a few seconds while the app connects
  this.timeout(10000)

  before(async () => {
    await ApartmentCheck.insertMany(testChecks)
    await Comparable.insertMany(testComparables)
  })

  after(async () => {
    await ApartmentCheck.deleteMany({ id: { $in: testChecks.map(c => c.id) } })
    await Comparable.deleteMany({ checkId })
  })

  // Every comparable should be the same size as the check, in the order they were added.
  it('GET /comparables/:checkId returns apartments with the same bedrooms and bathrooms', async () => {
    const res = await request.execute(app).get(`/comparables/${checkId}`)
    expect(res).to.have.status(200)
    expect(res).to.be.json
    expect(res.body.map(apartment => apartment.id)).to.deep.equal([
      testComparables[0].id,
      testComparables[1].id,
    ])
    res.body.forEach(apartment => {
      expect(apartment.areaId).to.equal(areaId)
      expect(apartment.bedrooms).to.equal(2)
      expect(apartment.bathrooms).to.equal(1)
    })
  })

  // The 1-bed comparable is near the check but a different size, so it should be left out.
  it('GET /comparables/:checkId leaves out apartments of a different size', async () => {
    const res = await request.execute(app).get(`/comparables/${checkId}`)
    expect(res).to.have.status(200)
    const ids = res.body.map(apartment => apartment.id)
    expect(ids).to.not.include(testComparables[2].id)
  })

  // Each comparable should have exactly what the Comparables screen shows.
  it('GET /comparables/:checkId returns the fields the screen needs', async () => {
    const res = await request.execute(app).get(`/comparables/${checkId}`)
    expect(res).to.have.status(200)
    expect(res.body[0]).to.deep.equal(testComparables[0])
  })

  // Bug C3: a new check used to get 0 comparables, because only the seeded checks had any saved
  // under their own ID. It should get the comparables in its area that are the same size.
  it('GET /comparables/:checkId returns comparables for a brand-new check in the same area', async () => {
    const res = await request.execute(app).get(`/comparables/${newCheck.id}`)
    expect(res).to.have.status(200)
    expect(res.body.map(apartment => apartment.id)).to.deep.equal([
      testComparables[0].id,
      testComparables[1].id,
    ])
  })

  // Comparables from another area are not similar apartments nearby, so a check there gets none.
  it('GET /comparables/:checkId leaves out apartments in other areas', async () => {
    const res = await request
      .execute(app)
      .get(`/comparables/${otherAreaCheck.id}`)
    expect(res).to.have.status(200)
    expect(res.body).to.deep.equal([])
  })

  // A check ID that is not saved should return 404.
  it('GET /comparables/:checkId returns 404 for an unknown check', async () => {
    const res = await request.execute(app).get('/comparables/chk-nowhere')
    expect(res).to.have.status(404)
    expect(res.body.error).to.equal('Apartment check not found.')
  })
})
