// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ReportDocument } from '../core/model'
import { printDocument } from '../export/browserPrint'
import { DocumentView } from './DocumentView'
import { cssString, pageStyle } from './pageStyle'

afterEach(cleanup)

const base: ReportDocument = {
  reportId: 'x', title: 'تقرير اختبار', orientation: 'portrait', generatedAt: '2026-12-02T09:30:00.000Z', generatedBy: 'مدير',
  filters: [{ label: 'المنطقة', value: 'شبرا' }], empty: false, sections: [],
}
const doc = (over: Partial<ReportDocument> = {}): ReportDocument => ({ ...base, ...over })

describe('DocumentView', () => {
  it('shows branding, title, generator, and applied filters', () => {
    render(<DocumentView document={doc()} />)
    expect(screen.getByText('خدمة الأنبا أبرام لأخوة الرب')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('تقرير اختبار')
    expect(screen.getByText(/أنشأه: مدير/)).toBeTruthy()
    expect(screen.getByText(/المنطقة: شبرا/)).toBeTruthy()
  })

  it('says plainly when no filter was applied', () => {
    render(<DocumentView document={doc({ filters: [] })} />)
    expect(screen.getByText(/بدون فلاتر/)).toBeTruthy()
  })

  it('renders tables with repeating header, missing values, zero, money, and totals', () => {
    render(<DocumentView document={doc({ sections: [{
      kind: 'table', id: 't', title: 'الجدول', emptyText: 'فارغ',
      columns: [{ key: 'a', label: 'الاسم', type: 'text' }, { key: 'b', label: 'العدد', type: 'number' }, { key: 'c', label: 'التاريخ', type: 'date' }],
      rows: [{ a: 'س', b: 0, c: '2026-03-05' }, { a: null, b: null, c: null }],
      totals: [{ label: 'الإجمالي', value: 0, type: 'number' }],
    }] })} />)
    const table = screen.getByRole('table')
    expect(table.querySelector('thead')).toBeTruthy()
    const cells = within(table).getAllByRole('row').map((r) => r.textContent)
    expect(cells[1]).toContain('٠')
    expect(cells[1]).toContain('05/03/2026')
    expect(cells[2]).toBe('———')
    expect(table.querySelector('tfoot')?.textContent).toContain('الإجمالي')
  })

  it('shows the empty text for tables without rows, and no table', () => {
    render(<DocumentView document={doc({ sections: [{ kind: 'table', id: 't', title: 'ج', emptyText: 'لا توجد سجلات', columns: [], rows: [] }] })} />)
    expect(screen.getByText('لا توجد سجلات')).toBeTruthy()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('metrics and distributions state their basis and denominator', () => {
    render(<DocumentView document={doc({ sections: [
      { kind: 'metrics', id: 'm', title: 'مؤشرات', items: [{ label: 'الأسر', value: 12, type: 'number', basis: 'الأسر النشطة فقط' }] },
      { kind: 'distribution', id: 'd', title: 'التوزيع', total: 4, basis: 'من إجمالي ٤ أفراد', items: [{ label: 'ذكور', count: 1 }, { label: 'غير مسجل', count: 3 }] },
    ] })} />)
    expect(screen.getByText('الأسر النشطة فقط')).toBeTruthy()
    expect(screen.getByText('من إجمالي ٤ أفراد')).toBeTruthy()
    expect(screen.getByText(/٣ \(٧٥٪\)/)).toBeTruthy()
  })

  it('a distribution with a zero denominator shows no percentages and does not divide by zero', () => {
    render(<DocumentView document={doc({ sections: [{ kind: 'distribution', id: 'd', title: 'ت', total: 0, basis: 'لا أفراد', items: [{ label: 'أ', count: 0 }] }] })} />)
    expect(screen.getByText(/٠ \(—\)/)).toBeTruthy()
  })

  it('long Arabic/Latin text and notes are kept intact', () => {
    const long = 'شارع طويل جدًا Block 12 '.repeat(60)
    render(<DocumentView document={doc({ sections: [{ kind: 'notes', id: 'n', title: 'ملاحظات', paragraphs: [long] }] })} />)
    expect(screen.getByText(long.trim())).toBeTruthy()
  })

  it('uses the named A4 page for its orientation', () => {
    const { container } = render(<DocumentView document={doc({ orientation: 'landscape' })} />)
    expect(container.querySelector('.report-doc.report-landscape')).toBeTruthy()
    expect(container.querySelector('style')?.textContent).toContain('size: A4 landscape')
  })
})

describe('page style', () => {
  it('cannot be broken out of by quotes, slashes, or markup in the title', () => {
    const evil = 'a"; } body { display:none } /* \\ </style> \n x'
    const css = pageStyle({ title: evil, orientation: 'portrait', generatedAt: base.generatedAt })
    const inner = cssString(evil).slice(1, -1)
    expect(inner.replace(/\\./g, '')).not.toContain('"')
    expect(css).not.toContain('</style>')
    expect(cssString('a"b\\c\nd')).toBe('"a\\"b\\\\c d"')
  })
  it('has page numbers and hides the running header on the first page', () => {
    const css = pageStyle(base)
    expect(css).toContain('counter(page, arabic-indic)')
    expect(css).toContain('counter(pages, arabic-indic)')
    expect(css).toMatch(/:first \{ @top-right \{ content: none \} \}/)
  })
})

describe('print exporter', () => {
  it('names the file after the report and restores the page title', async () => {
    const seen: string[] = []
    const target = { document: { title: 'التطبيق' }, print: vi.fn(() => { seen.push(target.document.title) }) } as unknown as Window
    await printDocument(base, target)
    expect(seen).toEqual(['تقرير اختبار — 02/12/2026'])
    expect(target.document.title).toBe('التطبيق')
  })
  it('restores the title even if printing throws', async () => {
    const target = { document: { title: 'التطبيق' }, print: () => { throw new Error('x') } } as unknown as Window
    await expect(printDocument(base, target)).rejects.toThrow()
    expect(target.document.title).toBe('التطبيق')
  })
})
