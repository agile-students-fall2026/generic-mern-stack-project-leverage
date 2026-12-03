import 'dotenv/config'
import fs from 'fs'
import mongoose from 'mongoose'
import User from './models/User.js'
import BankConnection from './models/BankConnection.js'
import Report from './models/Report.js'

// loads the demo data from back-end/data into the database, run with: npm run seed
const users = JSON.parse(
  fs.readFileSync(new URL('./data/users.json', import.meta.url)),
)
const bankConnection = JSON.parse(
  fs.readFileSync(new URL('./data/bank-connection.json', import.meta.url)),
)
const report = JSON.parse(
  fs.readFileSync(new URL('./data/report.json', import.meta.url)),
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

  // Maya's Reliability Report, with every section shared
  await Report.deleteMany({})
  await Report.create({ user: maya._id, ...report })
  console.log("Added Maya's report")
  await mongoose.disconnect()
}

seed()