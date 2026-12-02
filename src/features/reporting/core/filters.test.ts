import { describe, expect, it } from 'vitest'
import { defaultFilters, describeFilters, parseFilters, type FilterDefinition } from './filters'
import { ReportError } from './errors'

const definitions: FilterDefinition[] = [
  { id: 'period', label: 'الفترة', type: 'dateRange' },
  { id: 'family', label: 'الأسرة', type: 'select', options: { source: 'families' }, required: true },
  { id: 'gender', label: 'النوع', type: 'select', options: [{ value: 'male', label: 'ذكر' }] },
  { id: 'age', label: 'السن', type: 'numberRange', min: 0, max: 120 },
  { id: 'q', label: 'بحث', type: 'text', maxLength: 5 },
  { id: 'sections', label: 'الأقسام', type: 'sections', defaults: ['members'],
    options: [{ value: 'members', label: 'الأفراد' }, { value: 'visits', label: 'الافتقاد' }] },
]
const fieldsOf = (raw: Record<string, unknown>) => {
  try { parseFilters(definitions, raw) } catch (e) { return Object.keys((e as ReportError).fields ?? {}) }
  return []
}

describe('filters', () => {
  it('defaults are fresh copies (reset is safe)', () => {
    const a = defaultFilters(definitions)
    ;(a.sections as string[]).push('visits')
    expect(defaultFilters(definitions).sections).toEqual(['members'])
  })

  it('treats optional blanks as unset', () => {
    expect(parseFilters(definitions, { family: 'f1', gender: '', q: '  ' })).toEqual({
      period: { from: null, to: null }, family: 'f1', gender: null,
      age: { min: null, max: null }, q: null, sections: ['members'],
    })
  })

  it('accepts Arabic digits and orders sections', () => {
    const v = parseFilters(definitions, { family: 'f', age: { min: '٥', max: '١٢' }, sections: ['visits', 'members', 'visits'] })
    expect(v.age).toEqual({ min: 5, max: 12 })
    expect(v.sections).toEqual(['members', 'visits'])
  })

  it.each([
    [{}, 'family'],
    [{ period: { from: '2026-02-30' } }, 'period'],
    [{ period: { from: '2026-03-02', to: '2026-03-01' } }, 'period'],
    [{ gender: 'other' }, 'gender'],
    [{ age: { min: -1 } }, 'age'],
    [{ age: { min: 121 } }, 'age'],
    [{ age: { min: 1.5 } }, 'age'],
    [{ age: { min: 10, max: 5 } }, 'age'],
    [{ q: '123456' }, 'q'],
    [{ q: 7 }, 'q'],
    [{ sections: ['secret'] }, 'sections'],
    [{ unknown: '1' }, 'unknown'],
  ])('rejects %j', (raw, field) => {
    expect(fieldsOf({ ...(field === 'family' ? {} : { family: 'f' }), ...raw })).toEqual([field])
  })

  it('describes only active filters, with names for database options', () => {
    const values = parseFilters(definitions, { family: 'f1', period: { from: '2026-01-05' }, age: { max: 9 } })
    expect(describeFilters(definitions, values, (_, v) => (v === 'f1' ? 'أسرة أ' : undefined))).toEqual([
      { label: 'الفترة', value: 'من 05/01/2026' },
      { label: 'الأسرة', value: 'أسرة أ' },
      { label: 'السن', value: 'إلى 9' },
      { label: 'الأقسام', value: 'الأفراد' },
    ])
  })

  it('never prints a raw ID when a label is unknown', () => {
    const out = describeFilters(definitions, parseFilters(definitions, { family: 'secret-uuid' }))
    expect(JSON.stringify(out)).not.toContain('secret-uuid')
  })
})
