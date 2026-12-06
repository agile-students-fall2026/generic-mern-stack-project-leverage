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

// the check is a 2 bed, 1 bath apartment
const testCheck = {
  id: checkId,
  user: new mongoose.Types.ObjectId(),
  address: '31-18 30th Ave, Astoria',
  areaId: 'astoria',
  askingRent: 2450,
  bedrooms: 2,
  bathrooms: 1,
  rangeLow: 2330,
  rangeHigh: 2570,
  localAverage: 2450,
  percentVsAverage: 0,
  checkedOn: '2026-12-05',
}

// two comparables the same size as the check, and one with a different number of bedrooms
function comparable(n, bedrooms) {
  return {
    id: `test-cmp-${n}-${stamp}`,
    checkId,
    address: `${n} Test St`,
    areaId: 'astoria',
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
    await ApartmentCheck.create(testCheck)
    await Comparable.insertMany(testComparables)
  })

  after(async () => {
    await ApartmentCheck.deleteOne({ id: checkId })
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
      expect(apartment.checkId).to.equal(checkId)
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

  // A check ID that is not saved should return 404.
  it('GET /comparables/:checkId returns 404 for an unknown check', async () => {
    const res = await request.execute(app).get('/comparables/chk-nowhere')
    expect(res).to.have.status(404)
    expect(res.body.error).to.equal('Apartment check not found.')
  })
})
