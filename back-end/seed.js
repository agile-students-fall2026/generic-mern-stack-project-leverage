import 'dotenv/config'
import fs from 'fs'
import mongoose from 'mongoose'
import User from './models/User.js'
import FollowedArea from './models/FollowedArea.js'
import BankConnection from './models/BankConnection.js'
import Report from './models/Report.js'
import ShareLink from './models/ShareLink.js'
import RentTrend from './models/RentTrend.js'
import ApartmentCheck from './models/ApartmentCheck.js'
import Notification from './models/Notification.js'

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
const notifications = JSON.parse(
  fs.readFileSync(new URL('./data/notifications.json', import.meta.url)),
)
const apartmentChecks = JSON.parse(
  fs.readFileSync(new URL('./data/apartment-checks.json', import.meta.url)),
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

  // Maya's three apartment checks
  await ApartmentCheck.deleteMany({})
  for (const check of apartmentChecks) {
    await ApartmentCheck.create({ user: maya._id, ...check })
  }
  console.log(`Added ${apartmentChecks.length} apartment checks`)

  // Maya's four notifications
  await Notification.deleteMany({})
  for (const notification of notifications) {
    await Notification.create({ user: maya._id, ...notification })
  }
  console.log(`Added ${notifications.length} notifications`)

  // the rent trend for every area
  await RentTrend.deleteMany({})
  await RentTrend.insertMany(rentTrends)
  console.log(`Added ${rentTrends.length} rent trends`)
  await mongoose.disconnect()
}

seed()
