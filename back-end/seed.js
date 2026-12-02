import 'dotenv/config'
import fs from 'fs'
import mongoose from 'mongoose'
import User from './models/User.js'

// loads the demo data from back-end/data into the database, run with: npm run seed
const users = JSON.parse(
  fs.readFileSync(new URL('./data/users.json', import.meta.url)),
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
  await mongoose.disconnect()
}

seed()
