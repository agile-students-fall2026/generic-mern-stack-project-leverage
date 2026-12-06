import { use, expect } from 'chai'
import { default as chaiHttp, request } from 'chai-http'
import app from '../app.js'
import Area from '../models/Area.js'
import RentTrend from '../models/RentTrend.js'

use(chaiHttp)

// test areas of our own, so the tests don't depend on the seed data
const stamp = Date.now()
const testAreas = [
  {
    id: `test-area-a-${stamp}`,
    name: `Testville ${stamp}`,
    borough: `Testborough ${stamp}`,
    zipCodes: [`0${String(stamp).slice(-4)}`],
    averageRent: 2450,
    changePastYear: 4.8,
    popular: true,
  },
  {
    id: `test-area-b-${stamp}`,
    name: `Otherville ${stamp}`,
    borough: `Testborough ${stamp}`,
    zipCodes: [],
    averageRent: 3100,
    changePastYear: -1.2,
    popular: false,
  },
]
const testIds = testAreas.map(area => area.id)

// returns just the IDs of our test areas, so other areas in the database don't matter
function testAreaIds(areas) {
  return areas.map(area => area.id).filter(id => testIds.includes(id))
}

describe('areas routes', function () {
  // the first database request can take a few seconds while the app connects
  this.timeout(10000)

  // the first test area has a rent trend, the second one doesn't
  const testPoints = [
    { year: 2025, averageRent: 2380 },
    { year: 2026, averageRent: 2450 },
  ]

  before(async () => {
    await Area.insertMany(testAreas)
    await RentTrend.create({ areaId: testIds[0], points: testPoints })
  })

  after(async () => {
    await Area.deleteMany({ id: { $in: testIds } })
    await RentTrend.deleteMany({ areaId: { $in: testIds } })
  })

  // compares two areas by their IDs
  function compare(first, second) {
    return request.execute(app).get('/areas/compare').query({ first, second })
  }

  // With no options, every area should come back in the order it was added.
  it('GET /areas returns every area', async () => {
    const res = await request.execute(app).get('/areas')
    expect(res).to.have.status(200)
    expect(res).to.be.json
    expect(testAreaIds(res.body)).to.deep.equal(testIds)
    const area = res.body.find(item => item.id === testIds[0])
    expect(area).to.deep.equal(testAreas[0])
  })

  // popular=true should only return the popular areas.
  it('GET /areas?popular=true returns only popular areas', async () => {
    const res = await request.execute(app).get('/areas?popular=true')
    expect(res).to.have.status(200)
    expect(testAreaIds(res.body)).to.deep.equal([testIds[0]])
    res.body.forEach(area => expect(area.popular).to.equal(true))
  })

  // Searching by a ZIP code should find the area with that ZIP code.
  it('GET /areas?search= finds an area by ZIP code', async () => {
    const res = await request
      .execute(app)
      .get('/areas')
      .query({ search: testAreas[0].zipCodes[0] })
    expect(res).to.have.status(200)
    expect(testAreaIds(res.body)).to.deep.equal([testIds[0]])
  })

  // Searching by a borough should find every area in it.
  it('GET /areas?search= finds areas by borough', async () => {
    const res = await request
      .execute(app)
      .get('/areas')
      .query({ search: `testborough ${stamp}` })
    expect(res).to.have.status(200)
    expect(res.body.map(area => area.id)).to.deep.equal(testIds)
  })

  // A full address that mentions an area should find that area.
  it('GET /areas?search= finds an area from a full address', async () => {
    const res = await request
      .execute(app)
      .get('/areas')
      .query({ search: `31-18 30th Ave, Otherville ${stamp}` })
    expect(res).to.have.status(200)
    expect(res.body.map(area => area.id)).to.deep.equal([testIds[1]])
  })

  // A search that matches nothing should return an empty list.
  it('GET /areas?search= returns an empty list when nothing matches', async () => {
    const res = await request
      .execute(app)
      .get('/areas')
      .query({ search: `nothing-${stamp}` })
    expect(res).to.have.status(200)
    expect(res.body).to.be.an('array').that.is.empty
  })

  // One area by its ID.
  it('GET /areas/:areaId returns one area', async () => {
    const res = await request.execute(app).get(`/areas/${testIds[0]}`)
    expect(res).to.have.status(200)
    expect(res).to.be.json
    expect(res.body).to.deep.equal(testAreas[0])
  })

  // An ID that is not in the database should return 404.
  it('GET /areas/:areaId returns 404 for an unknown area', async () => {
    const res = await request.execute(app).get('/areas/nowhere')
    expect(res).to.have.status(404)
    expect(res.body.error).to.equal('No area with this ID')
  })

  // Two areas should come back in the order asked for, each with its rent trend points.
  it('GET /areas/compare returns both areas with their rent trends', async () => {
    const res = await compare(testIds[0], testIds[1])
    expect(res).to.have.status(200)
    expect(res).to.be.json
    expect(res.body.first).to.deep.equal({
      ...testAreas[0],
      points: testPoints,
    })
    expect(res.body.second).to.deep.equal({ ...testAreas[1], points: [] })
  })

  // Spaces around the IDs should be ignored.
  it('GET /areas/compare trims spaces around the IDs', async () => {
    const res = await compare(` ${testIds[1]} `, testIds[0])
    expect(res).to.have.status(200)
    expect(res.body.first.id).to.equal(testIds[1])
    expect(res.body.second.id).to.equal(testIds[0])
  })

  // An area that doesn't exist should return 404.
  it('GET /areas/compare returns 404 when an area does not exist', async () => {
    const res = await compare(testIds[0], 'nowhere')
    expect(res).to.have.status(404)
    expect(res.body.error).to.equal('No area with this ID')
  })

  // Both areas have to be sent.
  it('GET /areas/compare returns 400 when an area is missing', async () => {
    const res = await request
      .execute(app)
      .get('/areas/compare')
      .query({ second: testIds[1] })
    expect(res).to.have.status(400)
    expect(res.body.error).to.equal('Please choose the first area.')
  })

  // Comparing an area with itself should return 400.
  it('GET /areas/compare returns 400 for the same area twice', async () => {
    const res = await compare(testIds[0], testIds[0])
    expect(res).to.have.status(400)
    expect(res.body.error).to.equal('Please choose two different areas.')
  })
})
