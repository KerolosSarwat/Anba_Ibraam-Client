import type { Sheet } from 'write-excel-file/browser'
import { cairoDate, isIsoDate } from '../core/dates'
import { formatCell, formatGenerated } from '../core/format'
import type { CellType, CellValue, Column, ReportDocument, TableSection } from '../core/model'
import { SERVICE_NAME } from '../document/pageStyle'

/**
 * تصدير Excel من نفس ReportDocument المعروض، فلا تختلف البيانات عن المعاينة.
 * الخلية الفارغة تعني «غير مسجل». النصوص تُكتب نصوصًا دائمًا (لا صيغ)، فلا يُنفَّذ محتوى يبدأ بـ = أو +.
 */
type Cell = string | number | Date | { value: string | number | Date; [option: string]: unknown } | null
type SheetOut = Sheet<Blob>

const MAX_CELL_CHARS = 32_000 // حد Excel 32767 حرفًا للخلية
const HEADER = { fontWeight: 'bold', backgroundColor: '#EEF6F4', wrap: true, alignVertical: 'center' } as const
const BOLD = { fontWeight: 'bold' } as const

const clip = (text: string) => (text.length > MAX_CELL_CHARS ? `${text.slice(0, MAX_CELL_CHARS)}… (مقتطع)` : text)
const text = (value: string, extra: object = {}): Cell => ({ value: clip(value), type: String, wrap: true, alignVertical: 'top', ...extra })

export function toCell(value: CellValue, type: CellType): Cell {
  if (value === null || value === '') return null
  if (typeof value === 'object') {
    // مبلغ برمزه؛ رمز غير معتاد يُكتب نصًا حتى لا يُفسَّر تنسيق الرقم
    return /^[A-Za-z]{3}$/.test(value.currency) && Number.isFinite(value.amount)
      ? { value: value.amount, type: Number, format: `#,##0.00 "${value.currency.toUpperCase()}"`, alignVertical: 'top' }
      : text(formatCell(value, type))
  }
  if (type === 'date' && typeof value === 'string' && isIsoDate(value)) {
    const [y, m, d] = value.split('-').map(Number)
    return { value: new Date(Date.UTC(y, m - 1, d)), type: Date, format: 'dd/mm/yyyy', alignVertical: 'top' }
  }
  if (typeof value === 'number') return { value, type: Number, format: Number.isInteger(value) ? '#,##0' : '#,##0.00', alignVertical: 'top' }
  return text(value)
}

export const sheetName = (title: string, taken: Set<string>) => {
  const base = title.replace(/[\\/?*[\]:]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 31) || 'ورقة'
  let name = base
  for (let i = 2; taken.has(name.toLowerCase()); i++) name = `${base.slice(0, 31 - String(i).length - 1)} ${i}`
  taken.add(name.toLowerCase())
  return name
}

/** اسم ملف بحروف لاتينية فقط: تحميل الملفات بأسماء غير لاتينية يفشل في بعض المتصفحات فيفقد الامتداد */
export function fileName(doc: Pick<ReportDocument, 'reportId' | 'generatedAt'>) {
  return `${doc.reportId.replace(/[^a-z0-9-]/gi, '') || 'report'}-${cairoDate(doc.generatedAt)}.xlsx`
}

const width = (chars: number) => Math.min(50, Math.max(10, Math.ceil(chars) + 2))

function tableSheet(s: TableSection, name: string): SheetOut {
  const header: Cell[] = s.columns.map((c: Column) => ({ value: c.label, type: String, ...HEADER }))
  const rows: Cell[][] = s.rows.map((r) => s.columns.map((c) => toCell(r[c.key] ?? null, c.type)))
  // العرض من أطول قيمة في أول 300 صف، والخلايا الطويلة تلتف
  const widths = s.columns.map((c) => {
    const longest = Math.max(...s.rows.slice(0, 300).map((r) => formatCell(r[c.key] ?? null, c.type).length), 0)
    return width(Math.max(c.label.length, c.type === 'date' ? 10 : longest))
  })
  const data: Cell[][] = [header, ...rows]
  if (!rows.length) data.push([text(s.emptyText)])
  if (s.totals?.length) {
    data.push([])
    for (const t of s.totals) data.push([text(t.label, BOLD), toCell(t.value, t.type)])
  }
  return { sheet: name, data: data as never, columns: widths.map((w) => ({ width: w })), stickyRowsCount: 1, rightToLeft: true, orientation: 'landscape' }
}

function summarySheet(doc: ReportDocument, name: string): SheetOut {
  const rows: Cell[][] = [
    [text(doc.title, { fontWeight: 'bold', fontSize: 14 })],
    [text(SERVICE_NAME)],
  ]
  if (doc.subtitle) rows.push([text(doc.subtitle)])
  rows.push([], [text('تاريخ الإنشاء', BOLD), text(formatGenerated(doc.generatedAt))], [text('أنشأه', BOLD), text(doc.generatedBy)])
  rows.push([text('الفلاتر المطبقة', BOLD), text(doc.filters.length ? '' : 'بدون فلاتر (كل البيانات المتاحة لحسابك)')])
  for (const f of doc.filters) rows.push([text(f.label), text(f.value)])
  rows.push([text('ملاحظة', BOLD), text('الخلية الفارغة في جداول التقرير تعني «غير مسجل».')])

  for (const s of doc.sections) {
    if (s.kind === 'table') {
      rows.push([], [text(`${s.title}: انظر الورقة المنفصلة (${s.rows.length.toLocaleString('ar-EG')} صف)`, BOLD)])
      continue
    }
    rows.push([], [text(s.title, { ...BOLD, backgroundColor: '#EEF6F4' }), null, null])
    if (s.kind === 'details') for (const i of s.items) rows.push([text(i.label), toCell(i.value, i.type)])
    if (s.kind === 'metrics') for (const i of s.items) rows.push([text(i.label), toCell(i.value, i.type), text(i.basis)])
    if (s.kind === 'distribution') {
      rows.push([text(s.basis)])
      for (const i of s.items) rows.push([text(i.label), toCell(i.count, 'number'),
        s.total > 0 ? { value: i.count / s.total, type: Number, format: '0.0%' } : null])
    }
    if (s.kind === 'notes') for (const p of s.paragraphs) rows.push([text(p)])
  }
  return { sheet: name, data: rows as never, columns: [{ width: 32 }, { width: 42 }, { width: 42 }], rightToLeft: true, orientation: 'landscape' }
}

/** بنية المصنف بدون كتابة ملف: قابلة للاختبار */
export function buildSheets(doc: ReportDocument): SheetOut[] {
  const taken = new Set<string>()
  const summary = summarySheet(doc, sheetName('ملخص التقرير', taken))
  const tables = doc.sections.flatMap((s) => (s.kind === 'table' ? [tableSheet(s, sheetName(s.title, taken))] : []))
  return [summary, ...tables]
}

export type XlsxWriter = (sheets: SheetOut[], fileName: string) => Promise<void>

/** المكتبة تُحمَّل عند أول تصدير فقط */
const browserWriter: XlsxWriter = async (sheets, name) => {
  const { default: writeXlsxFile } = await import('write-excel-file/browser')
  await writeXlsxFile(sheets).toFile(name)
}

export async function exportExcel(doc: ReportDocument, write: XlsxWriter = browserWriter) {
  await write(buildSheets(doc), fileName(doc))
}

