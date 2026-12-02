import { describe, expect, it } from 'vitest'
import { createReportQuery, IN_CHUNK, REPORT_COLUMNS, type RowSource } from './query'
import { ids, memorySource } from './testing'

const columns = ['id'] as const

describe('column allowlist', () => {
  it('never allows national IDs, wildcards, or restricted tables', () => {
    const all = Object.values(REPORT_COLUMNS).flat() as string[]
    expect(all).not.toContain('national_id')
    expect(all).not.toContain('*')
    expect(Object.keys(REPORT_COLUMNS)).not.toContain('audit_logs')
    expect(Object.keys(REPORT_COLUMNS)).not.toContain('user_roles')
    expect(REPORT_COLUMNS.profiles).toEqual(['id', 'full_name'])
  })

  it.each([
    ['family_members', ['national_id'], []],
    ['family_members', ['*'], []],
    ['families', ['id,family_members(national_id)'], []],
    ['audit_logs', ['id'], []],
    ['toString', ['id'], []],
    ['families', [], []],
    ['family_members', ['id'], [{ column: 'national_id', op: 'eq', value: '1' }]],
  ])('rejects %s %j before any request', async (table, cols, where) => {
    const { source, requests } = memorySource([])
    await expect(createReportQuery(source)(table as 'families', { columns: cols as ['id'], where: where as [] }))
      .rejects.toMatchObject({ code: 'unsafe-query' })
    expect(requests).toHaveLength(0)
  })
})

describe('pagination', () => {
  it('reads every row beyond one page, even when the server caps pages lower', async () => {
    const { source, requests } = memorySource(ids(2500), 700)
    const rows = await createReportQuery(source)('families', { columns })
    expect(rows).toHaveLength(2500)
    expect(requests.map((r) => r.from)).toEqual([0, 700, 1400, 2100])
  })

  it('returns an empty list for empty tables', async () => {
    await expect(createReportQuery(memorySource([]).source)('families', { columns })).resolves.toEqual([])
  })

  it('fails instead of truncating above the row limit', async () => {
    await expect(createReportQuery(memorySource(ids(11)).source)('families', { columns, maxRows: 10 }))
      .rejects.toMatchObject({ code: 'too-large' })
  })

  const pages = (...list: { rows: { id: string }[]; count: number | null }[]): RowSource =>
    ({ page: async () => list.shift()! })

  it.each([
    ['count changes between pages', pages({ rows: ids(1), count: 3 }, { rows: [{ id: 'x' }], count: 2 })],
    ['a row repeats between pages', pages({ rows: ids(1), count: 2 }, { rows: ids(1), count: 2 })],
    ['a page comes back short', pages({ rows: ids(1), count: 2 }, { rows: [], count: 2 })],
  ])('detects inconsistency: %s', async (_, source) => {
    await expect(createReportQuery(source)('families', { columns })).rejects.toMatchObject({ code: 'data-changed' })
  })

  it('fails when the server gives no count', async () => {
    await expect(createReportQuery(pages({ rows: [], count: null }))('families', { columns }))
      .rejects.toMatchObject({ code: 'query-failed' })
  })
})

describe('in filters', () => {
  const data = ids(250).map((r) => ({ ...r, family_id: r.id }))

  it('splits long lists into chunks and de-duplicates values', async () => {
    const { source, requests } = memorySource(data)
    const values = data.map((r) => r.family_id)
    const rows = await createReportQuery(source)('visits', {
      columns: ['family_id'], where: [{ column: 'family_id', op: 'in', value: [...values, ...values] }],
    })
    expect(rows).toHaveLength(250)
    expect(requests).toHaveLength(Math.ceil(250 / IN_CHUNK))
  })

  it('applies the row limit across chunks', async () => {
    await expect(createReportQuery(memorySource(data).source)('visits', {
      columns, maxRows: 150, where: [{ column: 'family_id', op: 'in', value: data.map((r) => r.id) }],
    })).rejects.toMatchObject({ code: 'too-large' })
  })

  it('an empty list returns nothing — never everything', async () => {
    const { source, requests } = memorySource(data)
    await expect(createReportQuery(source)('visits', { columns, where: [{ column: 'family_id', op: 'in', value: [] }] }))
      .resolves.toEqual([])
    expect(requests).toHaveLength(0)
  })
})

it('stops when aborted', async () => {
  const controller = new AbortController()
  controller.abort()
  const { source, requests } = memorySource(ids(1))
  await expect(createReportQuery(source, controller.signal)('families', { columns })).rejects.toThrow()
  expect(requests).toHaveLength(0)
})
