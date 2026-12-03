import express from 'express'
import fs from 'fs'
import { body } from 'express-validator'
import requireAuth from '../middleware/auth.js'
import validate from '../middleware/validate.js'
import ApartmentCheck from '../models/ApartmentCheck.js'
import Report from '../models/Report.js'

// areas and comparable apartments are the same for every renter, so they still come from the data files
const areas = JSON.parse(
  fs.readFileSync(new URL('../data/areas.json', import.meta.url))
)
const comparables = JSON.parse(
  fs.readFileSync(new URL('../data/comparables.json', import.meta.url))
)

// same money format as formatRent in the front-end's format.js
function formatRent(amount) {
  return `$${amount.toLocaleString('en-US')}`
}

function roundToNearest25(amount) {
  return Math.round(amount / 25) * 25
}

// Builds the suggested message from the renter's numbers.
// Moved here from NegotiationMessage.jsx so the back-end drafts the message.
function draftMessage({
  check,
  areaName,
  comparableCount,
  currentRent,
  proposedRent,
  report,
  firstName,
}) {
  const isRenewal = currentRent > 0
  const percent = Math.round(
    ((proposedRent - check.localAverage) / check.localAverage) * 100
  )

  let comparison = 'right at the local average'
  if (percent > 0) {
    comparison = `about ${percent}% above the local average`
  } else if (percent < 0) {
    comparison = `about ${Math.abs(percent)}% below the local average`
  }

  const opening = isRenewal
    ? `Thank you for sending the renewal terms for ${check.address}. Before I sign, I looked at what similar apartments nearby rent for.`
    : `Thank you for showing me ${check.address}. Before I apply, I looked at what similar apartments nearby rent for.`

  const market = `${comparableCount} comparable ${
    check.bedrooms
  }-bedroom apartments in ${areaName} rent for between ${formatRent(
    check.rangeLow
  )} and ${formatRent(check.rangeHigh)}, and the local average is ${formatRent(
    check.localAverage
  )}.`

  let rent = `At ${formatRent(proposedRent)}, the rent is ${comparison}.`
  if (isRenewal) {
    const change = Math.round(
      ((proposedRent - currentRent) / currentRent) * 100
    )
    // compare the proposed rent with the current rent
    let changeText = `${change}% higher than`
    if (change < 0) {
      changeText = `${Math.abs(change)}% lower than`
    } else if (change === 0) {
      changeText = 'the same as'
    }
    rent = `The proposed rent of ${formatRent(
      proposedRent
    )} is ${changeText} my current ${formatRent(
      currentRent
    )}, and puts it ${comparison}.`
  }

  const paragraphs = ['Hi,', opening, `${market} ${rent}`]

  if (report) {
    paragraphs.push(
      `I've also paid rent on time ${report.onTimePayments} out of ${report.totalPayments} months, verified through Leverage, so you can count on me as a reliable tenant.`
    )
  }

  if (percent > 0) {
    const target = roundToNearest25(
      Math.max(check.localAverage, isRenewal ? currentRent : 0)
    )
    paragraphs.push(
      `Would you consider ${formatRent(
        target
      )} a month? I'd be glad to sign at that rent.`
    )
  } else {
    paragraphs.push(
      "The rent looks fair for the area, and I'd be glad to move forward."
    )
  }

  paragraphs.push(`Thank you,\n${firstName}`)
  return paragraphs.join('\n\n')
}

const router = express.Router()

// check the Negotiation message form before it is used
const messageChecks = [
  body('checkId').trim().notEmpty().withMessage('Please choose an apartment.'),
  body('proposedRent')
    .isFloat({ gt: 0 })
    .withMessage('Please enter the proposed rent.')
    .toFloat(),
  body('currentRent')
    .optional({ values: 'falsy' })
    .isFloat({ gt: 0 })
    .withMessage('The current rent must be more than $0.')
    .toFloat(),
  body('includeReport')
    .optional()
    .isBoolean({ strict: true })
    .withMessage('Include report must be true or false.'),
]

// draft the message from the logged-in renter's apartment check, report and name
router.post('/', requireAuth, messageChecks, validate, async (req, res) => {
  const { checkId, currentRent, proposedRent, includeReport } = req.body

  try {
    const check = await ApartmentCheck.findOne({
      id: checkId,
      user: req.user._id,
    })
    if (!check) {
      return res.status(404).json({ error: 'Apartment check not found.' })
    }

    // only load the Reliability Report when the renter wants it in the message
    let report = null
    if (includeReport) {
      report = await Report.findOne({ user: req.user._id })
    }

    const area = areas.find(item => item.id === check.areaId)
    // apartments in the same area with the same bedrooms and bathrooms
    const comparableCount = comparables.filter(
      item =>
        item.areaId === check.areaId &&
        item.bedrooms === check.bedrooms &&
        item.bathrooms === check.bathrooms
    ).length

    const message = draftMessage({
      check,
      areaName: area ? area.name : '',
      comparableCount,
      currentRent: Number(currentRent) || 0,
      proposedRent,
      report,
      firstName: req.user.name.split(' ')[0],
    })

    res.json({ message })
  } catch (err) {
    res.status(500).json({ error: 'Could not draft the message.' })
  }
})

export default router
