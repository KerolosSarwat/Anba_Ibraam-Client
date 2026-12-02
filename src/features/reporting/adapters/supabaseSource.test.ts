import { createClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { createReportQuery } from '../core/query'
import { createSupabaseSource } from './supabaseSource'

/** يلتقط طلبات supabase-js الفعلية دون أي خادم */
function capture(respond: () => Response) {
  const requests: URL[] = []
  const client = createClient('https://example.test', 'sb_publishable_test', {
    global: { fetch: async (input) => { requests.push(new URL(String(input))); return respond() } },
  })
  return { requests, source: createSupabaseSource(() => client) }
}

describe('supabase adapter', () => {
  it('sends explicit columns and pushes every filter to the database', async () => {
    const { requests, source } = capture(() => new Response('[]', { headers: { 'content-range': '*/0' } }))
    await createReportQuery(source)('visits', {
      columns: ['visit_date'],
      where: [
        { column: 'visit_date', op: 'gte', value: '2026-01-01' },
        { column: 'visit_date', op: 'lte', value: '2026-01-31' },
        { column: 'family_id', op: 'in', value: ['a', 'b'] },
        { column: 'visit_type', op: 'eq', value: 'home' },
        { column: 'notes', op: 'isNull' },
      ],
    })
    const q = requests[0].searchParams
    expect(requests[0].pathname).toBe('/rest/v1/visits')
    expect(q.get('select')).toBe('id,visit_date')
    expect(q.getAll('visit_date')).toEqual(['gte.2026-01-01', 'lte.2026-01-31'])
    expect(q.get('family_id')).toBe('in.(a,b)')
    expect(q.get('visit_type')).toBe('eq.home')
    expect(q.get('notes')).toBe('is.null')
    expect(q.get('order')).toBe('id.asc')
  })

  it('throws database errors instead of returning empty data', async () => {
    const { source } = capture(() => new Response('{"code":"42501","message":"permission denied"}', { status: 403 }))
    await expect(createReportQuery(source)('families', { columns: ['id'] })).rejects.toMatchObject({ code: '42501' })
  })
})
