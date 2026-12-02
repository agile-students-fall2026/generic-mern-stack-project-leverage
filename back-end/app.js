import 'dotenv/config'
import express from 'express'
import morgan from 'morgan'
import cors from 'cors'
import mongoose from 'mongoose'
import passport from 'passport'
import jwtStrategy from './config/jwt-config.js'
import authRouter from './routes/auth.js'
import landlordRouter from './routes/landlord.js'
import apartmentChecksRouter from './routes/apartmentChecks.js'
import rentTrendsRouter from './routes/rentTrends.js'
import negotiationMessageRouter from './routes/negotiationMessage.js'
import outcomesRouter from './routes/outcomes.js'
import bankConnectionRouter from './routes/bankConnection.js'
import reportRouter from './routes/report.js'
import shareLinksRouter from './routes/shareLinks.js'
import notificationsRouter from './routes/notifications.js'
import sharedReportsRouter from './routes/sharedReports.js'
import profileRouter from './routes/profile.js'
import followedAreasRouter from './routes/followedAreas.js'
import areasRouter from './routes/areas.js'
import comparablesRouter from './routes/comparables.js'
const app = express()

// connect to MongoDB Atlas; tests use a separate database so they never touch the app's data
mongoose
  .connect(process.env.MONGODB_URI, {
    dbName: process.env.NODE_ENV === 'test' ? 'leverage-test' : 'leverage',
  })
  .then(() => console.log('Connected to MongoDB'))
  .catch(err => console.error(`Failed to connect to MongoDB: ${err}`))

// check JWTs on routes that use requireAuth
passport.use(jwtStrategy)
app.use(passport.initialize())

// log requests, but not during tests
app.use(morgan('dev', { skip: (req, res) => process.env.NODE_ENV === 'test' }))
app.use(cors())
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use('/static', express.static('public'))

app.get('/', (req, res) => {
  res.send('Leverage back-end is running')
})

app.use('/auth', authRouter)
app.use('/landlord', landlordRouter)
app.use('/apartment-checks', apartmentChecksRouter)
app.use('/rent-trends', rentTrendsRouter)
app.use('/negotiation-message', negotiationMessageRouter)
app.use('/outcomes', outcomesRouter)
app.use('/bank-connection', bankConnectionRouter)
app.use('/report', reportRouter)
app.use('/share-links', shareLinksRouter)
app.use('/notifications', notificationsRouter)
app.use('/shared-reports', sharedReportsRouter)
app.use('/profile', profileRouter)
app.use('/followed-areas', followedAreasRouter)
app.use('/areas', areasRouter)
app.use('/comparables', comparablesRouter)

export default app
