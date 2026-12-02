import { describe, expect, it } from 'vitest'
import { loadOptions } from './options'
import { createReportQuery } from './query'
import { memorySource } from './testing'

const query = (rows: Record<string, unknown>[]) => createReportQuery(memorySource(rows).source)

describe('filter options', () => {
  it('areas: unique, trimmed, no blanks, sorted', async () => {
    const rows = [{ id: '1', area: ' شبرا ' }, { id: '2', area: 'شبرا' }, { id: '3', area: null }, { id: '4', area: '' }, { id: '5', area: 'الزيتون' }]
    expect(await loadOptions('areas', query(rows))).toEqual([{ value: 'الزيتون', label: 'الزيتون' }, { value: 'شبرا', label: 'شبرا' }])
  })
  it('families show name and code, with the id as value', async () => {
    expect(await loadOptions('families', query([{ id: 'f1', display_name: 'أسرة أ', family_code: 'F-1' }])))
      .toEqual([{ value: 'f1', label: 'أسرة أ (F-1)' }])
  })
  it('visit types are the app labels', async () => {
    expect((await loadOptions('visitTypes', query([]))).map((o) => o.value)).toEqual(['home', 'phone', 'church', 'other'])
  })
  it('empty tables give empty options', async () => {
    for (const s of ['families', 'servants', 'areas', 'assistanceTypes'] as const) expect(await loadOptions(s, query([]))).toEqual([])
  })
})
