import { describe, expect, it, vi } from 'vitest'
import type { ReportDocument } from '../core/model'
import { buildSheets, exportExcel, fileName, sheetName, toCell } from './excel'

const doc = (over: Partial<ReportDocument> = {}): ReportDocument => ({
  reportId: 'x', title: 'تقرير: الأسر؟', orientation: 'portrait', generatedAt: '2026-12-02T09:30:00.000Z', generatedBy: 'مدير',
  filters: [{ label: 'المنطقة', value: 'شبرا' }], empty: false, sections: [], ...over,
})
const table = (rows: Record<string, never>[] | object[], title = 'الأسر') => ({
  kind: 'table' as const, id: title, title, emptyText: 'لا توجد سجلات',
  columns: [{ key: 'n', label: 'الاسم', type: 'text' as const }, { key: 'c', label: 'العدد', type: 'number' as const }, { key: 'd', label: 'التاريخ', type: 'date' as const }, { key: 'm', label: 'المبلغ', type: 'money' as const }],
  rows: rows as never,
})
const value = (cell: unknown) => (cell && typeof cell === 'object' ? (cell as { value: unknown }).value : cell)

describe('cells', () => {
  it('missing values are empty cells; zero is kept', () => {
    expect(toCell(null, 'text')).toBeNull()
    expect(toCell('', 'date')).toBeNull()
    expect(value(toCell(0, 'number'))).toBe(0)
  })
  it('text that looks like a formula stays text', () => {
    const cell = toCell('=HYPERLINK("http://x","y")', 'text') as { type: unknown; value: string }
    expect(cell.type).toBe(String)
    expect(cell.value.startsWith('=')).toBe(true)
  })
  it('dates are real dates at UTC midnight; invalid dates stay text', () => {
    expect(value(toCell('2026-03-05', 'date'))).toEqual(new Date(Date.UTC(2026, 2, 5)))
    expect(value(toCell('2026-02-30', 'date'))).toBe('2026-02-30')
  })
  it('money stays numeric with its own currency; odd currency codes become text', () => {
    expect(toCell({ amount: 1500.5, currency: 'egp' }, 'money')).toMatchObject({ value: 1500.5, format: '#,##0.00 "EGP"' })
    expect(toCell({ amount: 5, currency: 'x"y' }, 'money')).toMatchObject({ type: String })
  })
  it('over-long text is clipped with a visible marker', () => {
    const v = value(toCell('س'.repeat(40_000), 'text')) as string
    expect(v.length).toBeLessThan(32_767)
    expect(v.endsWith('(مقتطع)')).toBe(true)
  })
})

describe('names', () => {
  it('sheet names respect Excel rules and stay unique', () => {
    const taken = new Set<string>()
    expect(sheetName('أسر [نشطة]: كل/المناطق?*', taken)).toBe('أسر نشطة كل المناطق')
    expect(sheetName('أسر نشطة كل المناطق', taken)).toBe('أسر نشطة كل المناطق 2')
    expect(sheetName('x'.repeat(50), new Set()).length).toBe(31)
    const t2 = new Set<string>(); sheetName('x'.repeat(40), t2)
    expect(sheetName('x'.repeat(40), t2).length).toBeLessThanOrEqual(31)
    expect(sheetName('???', new Set())).toBe('ورقة')
  })
  it('file name is ASCII-only with the Cairo date and always has the extension', () => {
    expect(fileName(doc({ reportId: 'family-report', generatedAt: '2026-01-31T22:30:00Z' }))).toBe('family-report-2026-02-01.xlsx')
    expect(fileName(doc({ reportId: 'تقرير' }))).toBe('report-2026-12-02.xlsx')
  })
})

describe('workbook', () => {
  it('summary sheet first, then one RTL sheet per table with a frozen header', () => {
    const sheets = buildSheets(doc({ sections: [table([]), table([], 'الأسر')] }))
    expect(sheets.map((s) => s.sheet)).toEqual(['ملخص التقرير', 'الأسر', 'الأسر 2'])
    for (const s of sheets) expect(s.rightToLeft).toBe(true)
    expect(sheets[1].stickyRowsCount).toBe(1)
  })

  it('exports exactly the rows of the document, in order', () => {
    const rows = [{ n: 'ب', c: 2, d: '2026-03-01', m: null }, { n: null, c: null, d: null, m: { amount: 10, currency: 'EGP' } }]
    const [, t] = buildSheets(doc({ sections: [table(rows)] }))
    const data = t.data as unknown[][]
    expect(data).toHaveLength(3)
    expect(data[0].map(value)).toEqual(['الاسم', 'العدد', 'التاريخ', 'المبلغ'])
    expect(data[1].map(value)).toEqual(['ب', 2, new Date(Date.UTC(2026, 2, 1)), null])
    expect(data[2][0]).toBeNull()
  })

  it('an empty table still says so, and totals are kept', () => {
    const s = { ...table([]), totals: [{ label: 'الإجمالي', value: 0, type: 'number' as const }] }
    const data = buildSheets(doc({ sections: [s] }))[1].data as unknown[][]
    expect(value(data[1][0])).toBe('لا توجد سجلات')
    expect(data.at(-1)?.map(value)).toEqual(['الإجمالي', 0])
  })

  it('column widths are sensible: not tiny, never huge', () => {
    const long = [{ n: 'ش'.repeat(500), c: 1, d: '2026-01-01', m: null }]
    const widths = (buildSheets(doc({ sections: [table(long)] }))[1].columns ?? []).map((c) => c.width as number)
    expect(Math.min(...widths)).toBeGreaterThanOrEqual(10)
    expect(Math.max(...widths)).toBeLessThanOrEqual(52)
  })

  it('summary carries title, generator, filters, bases and denominators', () => {
    const [s] = buildSheets(doc({ filters: [], sections: [
      { kind: 'metrics', id: 'm', title: 'مؤشرات', items: [{ label: 'الأسر', value: 3, type: 'number', basis: 'النشطة فقط' }] },
      { kind: 'distribution', id: 'd', title: 'توزيع', total: 4, basis: 'من ٤', items: [{ label: 'أ', count: 1 }] },
    ] }))
    const all = (s.data as unknown[][]).flat().map(value).join('|')
    for (const t of ['تقرير: الأسر؟', 'مدير', 'بدون فلاتر', 'النشطة فقط', 'من ٤']) expect(all).toContain(t)
    expect((s.data as unknown[][]).flat().some((c) => value(c) === 0.25)).toBe(true)
  })

  it('writes through the writer with the sheets and file name', async () => {
    const write = vi.fn(async () => {})
    await exportExcel(doc({ sections: [table([])] }), write)
    expect(write).toHaveBeenCalledWith(expect.any(Array), 'x-2026-12-02.xlsx')
  })

  it('does not swallow writer failures', async () => {
    await expect(exportExcel(doc(), async () => { throw new Error('disk') })).rejects.toThrow('disk')
  })
})
