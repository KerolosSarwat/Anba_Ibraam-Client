import { describe, expect, it } from 'vitest'
import { cairoDate, isIsoDate, timestampBounds } from './dates'
import { formatCell, NOT_RECORDED } from './format'

describe('Cairo dates', () => {
  it('maps a late UTC timestamp to the next Cairo day', () => {
    expect(cairoDate('2026-01-31T22:30:00Z')).toBe('2026-02-01')
  })
  it('uses winter (+2) and summer (+3) offsets', () => {
    expect(timestampBounds('2026-01-10', '2026-01-10'))
      .toEqual({ gte: '2026-01-09T22:00:00.000Z', lt: '2026-01-10T22:00:00.000Z' })
    expect(timestampBounds('2026-07-10', null)).toEqual({ gte: '2026-07-09T21:00:00.000Z', lt: null })
  })
  it('boundaries are exact on every day of a year, including DST changes', () => {
    for (let i = 0; i < 365; i++) {
      const day = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10)
      const start = Date.parse(timestampBounds(day, null).gte!)
      expect(cairoDate(new Date(start))).toBe(day)
      expect(cairoDate(new Date(start - 1))).not.toBe(day)
    }
  })
  it('validates real dates only', () => {
    expect(isIsoDate('2028-02-29')).toBe(true)
    for (const bad of ['2026-02-29', '2026-13-01', '1/2/2026', '']) expect(isIsoDate(bad)).toBe(false)
  })
})

describe('formatCell', () => {
  it('marks missing values and keeps zero', () => {
    expect(formatCell(null, 'text')).toBe(NOT_RECORDED)
    expect(formatCell('', 'date')).toBe(NOT_RECORDED)
    expect(formatCell(0, 'number')).not.toBe(NOT_RECORDED)
  })
  it('formats dates and leaves long mixed text intact', () => {
    expect(formatCell('2026-03-05', 'date')).toBe('05/03/2026')
    const long = 'شارع طويل جدًا Block 12 '.repeat(100)
    expect(formatCell(long, 'text')).toBe(long)
  })
  it('keeps the currency with money', () => {
    expect(formatCell({ amount: 150, currency: 'USD' }, 'money')).toMatch(/US|\$/)
  })
})
