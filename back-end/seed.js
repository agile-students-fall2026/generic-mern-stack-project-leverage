import 'dotenv/config'
import fs from 'fs'
import mongoose from 'mongoose'
import User from './models/User.js'
import FollowedArea from './models/FollowedArea.js'
import BankConnection from './models/BankConnection.js'
import Report from './models/Report.js'
import ShareLink from './models/ShareLink.js'
import RentTrend from './models/RentTrend.js'
import Area from './models/Area.js'
import ApartmentCheck from './models/ApartmentCheck.js'
import Comparable from './models/Comparable.js'
import Notification from './models/Notification.js'
import LinkOpen from './models/LinkOpen.js'

// loads the demo data from back-end/data into the database, run with: npm run seed
const users = JSON.parse(
  fs.readFileSync(new URL('./data/users.json', import.meta.url)),
)
const followedAreaIds = JSON.parse(
  fs.readFileSync(new URL('./data/followed-areas.json', import.meta.url)),
)
const bankConnection = JSON.parse(
  fs.readFileSync(new URL('./data/bank-connection.json', import.meta.url)),
)
const report = JSON.parse(
  fs.readFileSync(new URL('./data/report.json', import.meta.url)),
)
const shareLinks = JSON.parse(
  fs.readFileSync(new URL('./data/share-links.json', import.meta.url)),
)
const rentTrends = JSON.parse(
  fs.readFileSync(new URL('./data/rent-trends.json', import.meta.url)),
)
const areas = JSON.parse(
  fs.readFileSync(new URL('./data/areas.json', import.meta.url)),
)
const notifications = JSON.parse(
  fs.readFileSync(new URL('./data/notifications.json', import.meta.url)),
)
const apartmentChecks = JSON.parse(
  fs.readFileSync(new URL('./data/apartment-checks.json', import.meta.url)),
)
const comparables = JSON.parse(
  fs.readFileSync(new URL('./data/comparables.json', import.meta.url)),
)
const linkOpens = JSON.parse(
  fs.readFileSync(new URL('./data/link-opens.json', import.meta.url)),
)

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI, { dbName: 'leverage' })

  // start with no users, then add the demo users (the password is hashed when saved)
  await User.deleteMany({})
  for (const user of users) {
    await User.create({
      name: user.name,
      email: user.email,
      password: user.password,
      role: user.role,
    })
  }

  console.log(`Added ${users.length} users`)

  // Maya starts with no bank connected, so the demo starts at Connect bank
  const maya = await User.findOne({ email: 'maya.rahman@example.com' })
  await BankConnection.deleteMany({})
  await BankConnection.create({ user: maya._id, ...bankConnection })
  console.log("Added Maya's bank connection")

  // the areas Maya follows, added one at a time to keep their order
  await FollowedArea.deleteMany({})
  for (const areaId of followedAreaIds) {
    await FollowedArea.create({ user: maya._id, areaId })
  }
  console.log(`Added ${followedAreaIds.length} followed areas`)

  // Maya's Reliability Report, with every section shared
  await Report.deleteMany({})
  await Report.create({ user: maya._id, ...report })
  console.log("Added Maya's report")

  // Maya's share links, one on and one off
  await ShareLink.deleteMany({})
  for (const link of shareLinks) {
    await ShareLink.create({ user: maya._id, ...link })
  }
  console.log(`Added ${shareLinks.length} share links`)

  // the demo landlord has opened Maya's links, so the landlord screens have data
  const landlord = await User.findOne({ email: 'daniel.ortiz@example.com' })
  await LinkOpen.deleteMany({})
  for (const open of linkOpens) {
    const openedAt = new Date(Date.now() - open.daysAgo * 24 * 60 * 60 * 1000)

    // insert straight into the collection, so createdAt is the demo date instead of now
    await LinkOpen.collection.insertOne({
      linkId: open.linkId,
      renter: maya._id,
      landlord: landlord._id,
      createdAt: openedAt,
      updatedAt: openedAt,
    })
    await ShareLink.updateOne({ id: open.linkId }, { lastOpenedAt: openedAt })
  }
  console.log(`Added ${linkOpens.length} link opens`)

  // Maya's three apartment checks
  await ApartmentCheck.deleteMany({})
  for (const check of apartmentChecks) {
    await ApartmentCheck.create({ user: maya._id, ...check })
  }
  console.log(`Added ${apartmentChecks.length} apartment checks`)

  // the apartments near Maya's checks, in the same order as comparables.json
  await Comparable.deleteMany({})
  await Comparable.insertMany(comparables)
  console.log(`Added ${comparables.length} comparables`)

  // Maya's four notifications
  await Notification.deleteMany({})
  for (const notification of notifications) {
    await Notification.create({ user: maya._id, ...notification })
  }
  console.log(`Added ${notifications.length} notifications`)

  // every area, in the same order as areas.json
  await Area.deleteMany({})
  await Area.insertMany(areas)
  console.log(`Added ${areas.length} areas`)

  // the rent trend for every area
  await RentTrend.deleteMany({})
  await RentTrend.insertMany(rentTrends)
  console.log(`Added ${rentTrends.length} rent trends`)
  await mongoose.disconnect()
}

seed()
