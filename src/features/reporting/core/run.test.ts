import { FileText } from 'lucide-react'
import { describe, expect, it, vi } from 'vitest'
import type { Role } from '../../../types/roles'
import { reportRegistry } from '../reports'
import { toReportError } from './errors'
import { createRegistry, type ReportDefinition, type ReportUser } from './registry'
import { exportReport } from './renderer'
import { runReport } from './run'
import { memorySource } from './testing'

// تعريف خاص بالاختبار فقط — ليس تقريرًا حقيقيًا
const definition = (over: Partial<ReportDefinition> = {}): ReportDefinition => ({
  id: 'test-report', title: 'Test', titleAr: 'اختبار', description: 'x', category: 'families', icon: FileText,
  roles: ['admin'], formats: ['print'], orientation: 'portrait', emptyMessage: 'لا بيانات', version: 1,
  filters: [{ id: 'area', label: 'المنطقة', type: 'select', options: { source: 'areas' } }],
  provide: vi.fn(async () => ({ sections: [], empty: false, labels: { areas: { a: 'شبرا' } } })),
  ...over,
})
const user = (role: Role): ReportUser => ({ id: 'u', fullName: 'مستخدم', role })
const run = (d: ReportDefinition, extra: Partial<Parameters<typeof runReport>[1]> = {}) =>
  runReport(createRegistry([d]), { reportId: d.id, filters: {}, user: user('admin'), source: memorySource([]).source, ...extra })

describe('registry', () => {
  it('ships only finished reports, each with a unique stable id and a Stage-valid definition', () => {
    const ids = reportRegistry.list('admin').map((d) => d.id)
    expect(ids).toEqual(['family-comprehensive'])
    expect(reportRegistry.get('family-comprehensive', 'servant').titleAr).toBe('تقرير الأسرة الشامل')
  })
  it('lists only what the role may open', () => {
    const r = createRegistry([definition(), definition({ id: 'shared', roles: ['admin', 'servant'] })])
    expect(r.list('servant').map((d) => d.id)).toEqual(['shared'])
    expect(() => r.get('test-report', 'servant')).toThrowError(expect.objectContaining({ code: 'forbidden' }))
    expect(() => r.get('nope', 'admin')).toThrowError(expect.objectContaining({ code: 'unknown-report' }))
  })
  it.each([
    [[definition(), definition()]],
    [[definition({ id: 'Bad Id' })]],
    [[definition({ id: 'legacy' })]],
    [[definition({ roles: [] })]],
    [[definition({ formats: [] })]],
    [[definition({ filters: [{ id: 'a', label: 'a', type: 'text' }, { id: 'a', label: 'b', type: 'text' }] })]],
  ])('rejects invalid definitions', (list) => {
    expect(() => createRegistry(list)).toThrow()
  })
})

describe('runReport', () => {
  it('builds a frozen document with metadata and filter names', async () => {
    const doc = await run(definition(), { filters: { area: 'a' }, now: new Date('2026-11-30T10:00:00Z') })
    expect(doc).toMatchObject({
      reportId: 'test-report', title: 'اختبار', generatedBy: 'مستخدم', generatedAt: '2026-11-30T10:00:00.000Z',
      filters: [{ label: 'المنطقة', value: 'شبرا' }],
    })
    expect(doc).not.toHaveProperty('labels')
    expect(Object.isFrozen(doc.sections)).toBe(true)
  })

  it('never calls the provider for a forbidden role or invalid filters', async () => {
    const d = definition()
    await expect(run(d, { user: user('servant') })).rejects.toMatchObject({ code: 'forbidden' })
    await expect(run(d, { filters: { bogus: 1 } })).rejects.toMatchObject({ code: 'invalid-filters' })
    expect(d.provide).not.toHaveBeenCalled()
  })

  it('reads fresh data on every generation', async () => {
    const d = definition()
    await run(d); await run(d)
    expect(d.provide).toHaveBeenCalledTimes(2)
  })

  it('surfaces provider failures and keeps the cause', async () => {
    const cause = { code: 'PGRST205', message: 'x' }
    await expect(run(definition({ provide: async () => { throw cause } })))
      .rejects.toMatchObject({ code: 'query-failed', cause })
    await expect(run(definition({ provide: async () => { throw { code: '42501' } } })))
      .rejects.toMatchObject({ code: 'forbidden' })
  })

  it('discards the result if cancelled while loading', async () => {
    const c = new AbortController()
    const d = definition({ provide: async () => { c.abort(); return { sections: [], empty: false } } })
    await expect(run(d, { signal: c.signal })).rejects.toMatchObject({ code: 'cancelled' })
    expect(toReportError(new DOMException('x', 'AbortError')).code).toBe('cancelled')
  })
})

describe('export contract', () => {
  it('passes the very same document, and refuses disallowed or empty exports', async () => {
    const doc = await run(definition())
    const print = vi.fn(async () => {})
    await exportReport({ print, excel: print }, ['print'], 'print', doc)
    expect(print).toHaveBeenCalledWith(doc)
    await expect(exportReport({ excel: print }, ['print'], 'excel', doc)).rejects.toMatchObject({ code: 'unsupported-format' })
    await expect(exportReport({}, ['print'], 'print', doc)).rejects.toMatchObject({ code: 'unsupported-format' })
    await expect(exportReport({ print }, ['print'], 'print', { ...doc, empty: true })).rejects.toMatchObject({ code: 'not-found' })
    expect(print).toHaveBeenCalledTimes(1)
  })
})
