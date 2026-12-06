import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import Card from '../components/ui/Card.jsx'
import PercentChange from '../components/ui/PercentChange.jsx'
import ScreenTitle from '../components/ui/ScreenTitle.jsx'
import SectionTitle from '../components/ui/SectionTitle.jsx'
import { compareAreas, getAreas } from '../data/api.js'
import { formatRent } from '../data/format.js'

// Chart colors come from the theme in index.css (the fallbacks are the same values).
const FIRST_COLOR = 'var(--color-accent, #0f766e)'
const SECOND_COLOR = 'var(--color-ink, #16213a)'
const LINE = 'var(--color-line, #dce3ec)'
const MUTED = 'var(--color-muted, #5b6475)'

function axisRent(value) {
  return `$${value.toLocaleString('en-US')}`
}

// the average rent for one year, or nothing if the area has no point for it
function rentInYear(points, year) {
  const point = points.find(item => item.year === year)
  return point ? point.averageRent : undefined
}

// one row per year with both areas' average rent, for the chart
function chartRows(first, second) {
  const years = [...first.points, ...second.points].map(point => point.year)
  return [...new Set(years)]
    .sort((a, b) => a - b)
    .map(year => ({
      year,
      first: rentInYear(first.points, year),
      second: rentInYear(second.points, year),
    }))
}

// a drop-down of every area, styled like the team's text fields
function AreaPicker({ id, label, value, areas, onChange }) {
  return (
    <label htmlFor={id} className="block">
      <span className="mb-1.5 block text-sm font-medium text-ink">{label}</span>
      <select
        id={id}
        value={value}
        onChange={event => onChange(event.target.value)}
        className="w-full border border-line bg-surface px-3 py-3 text-base text-ink focus:border-ink focus:outline-none"
      >
        <option value="">Choose an area</option>
        {areas.map(area => (
          <option key={area.id} value={area.id}>
            {area.name}
          </option>
        ))}
      </select>
    </label>
  )
}

// one area's average rent and change over the past year
function AreaSummary({ area, color }) {
  return (
    <Card>
      <p className="flex items-center gap-2 font-semibold">
        <span className="h-3 w-3 shrink-0" style={{ background: color }} />
        {area.name}
      </p>
      <p className="mb-3 text-xs text-muted">{area.borough}</p>
      <p className="text-sm text-muted">Average rent</p>
      <p className="text-xl font-bold tracking-tight">
        {formatRent(area.averageRent)}
      </p>
      <p className="text-xs text-muted">
        <PercentChange value={area.changePastYear} /> past year
      </p>
    </Card>
  )
}

export default function CompareAreas() {
  // the chosen areas are kept in the address, e.g. /compare?first=astoria&second=williamsburg
  const [searchParams, setSearchParams] = useSearchParams()
  const firstId = searchParams.get('first') || ''
  const secondId = searchParams.get('second') || ''

  const [areas, setAreas] = useState([])

  // the last comparison the back-end answered, with the two areas it was for
  const [answer, setAnswer] = useState({ pair: '', result: null, error: '' })
  const pair = `${firstId}|${secondId}`
  const result = answer.pair === pair ? answer.result : null
  const error = answer.pair === pair ? answer.error : ''

  useEffect(() => {
    getAreas()
      .then(setAreas)
      .catch(() => setAreas([]))
  }, [])

  // compare once two different areas are chosen
  useEffect(() => {
    if (!firstId || !secondId || firstId === secondId) {
      return
    }
    let ignore = false
    compareAreas(firstId, secondId)
      .then(found => {
        if (!ignore) {
          setAnswer({ pair, result: found, error: '' })
        }
      })
      .catch(err => {
        if (!ignore) {
          setAnswer({ pair, result: null, error: err.message })
        }
      })
    return () => {
      ignore = true
    }
  }, [firstId, secondId, pair])

  // saves the chosen area in the address, an empty choice takes it out
  const choose = (key, areaId) => {
    const next = new URLSearchParams(searchParams)
    if (areaId) {
      next.set(key, areaId)
    } else {
      next.delete(key)
    }
    setSearchParams(next, { replace: true })
  }

  let message = ''
  if (!firstId || !secondId) {
    message = 'Choose two areas to compare their rents.'
  } else if (firstId === secondId) {
    message = 'Please choose two different areas.'
  } else if (error) {
    message = error
  }

  let differenceText = ''
  if (result) {
    const difference = result.second.averageRent - result.first.averageRent
    if (difference === 0) {
      differenceText = `${result.first.name} and ${result.second.name} cost the same on average.`
    } else {
      const pricier = difference > 0 ? result.second : result.first
      differenceText = `${pricier.name} costs ${formatRent(Math.abs(difference))} more per month on average.`
    }
  }

  return (
    <div>
      <ScreenTitle
        title="Compare areas"
        subtitle="See which neighborhood fits your budget."
      />

      <div className="mb-6 grid grid-cols-2 gap-3">
        <AreaPicker
          id="first-area"
          label="First area"
          value={firstId}
          areas={areas}
          onChange={areaId => choose('first', areaId)}
        />
        <AreaPicker
          id="second-area"
          label="Second area"
          value={secondId}
          areas={areas}
          onChange={areaId => choose('second', areaId)}
        />
      </div>

      {message && <p className="text-sm text-muted">{message}</p>}

      {!message && !result && (
        <p className="text-sm text-muted">Loading the comparison…</p>
      )}

      {result && (
        <>
          <div className="mb-3 grid grid-cols-2 gap-3">
            <AreaSummary area={result.first} color={FIRST_COLOR} />
            <AreaSummary area={result.second} color={SECOND_COLOR} />
          </div>

          <p className="mb-6 text-sm text-ink">{differenceText}</p>

          <SectionTitle>Average rent by year</SectionTitle>
          <div className="h-64 border border-line bg-surface py-4 pr-4">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartRows(result.first, result.second)}
                margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
              >
                <CartesianGrid stroke={LINE} vertical={false} />
                <XAxis
                  dataKey="year"
                  tick={{ fill: MUTED, fontSize: 12 }}
                  tickLine={false}
                  axisLine={{ stroke: LINE }}
                />
                <YAxis
                  tickFormatter={axisRent}
                  tick={{ fill: MUTED, fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                  width={60}
                  domain={['auto', 'auto']}
                />
                <Tooltip
                  formatter={value => `${formatRent(value)}/mo`}
                  labelStyle={{ fontWeight: 600 }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line
                  type="monotone"
                  dataKey="first"
                  name={result.first.name}
                  stroke={FIRST_COLOR}
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: FIRST_COLOR }}
                />
                <Line
                  type="monotone"
                  dataKey="second"
                  name={result.second.name}
                  stroke={SECOND_COLOR}
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: SECOND_COLOR }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </div>
  )
}
