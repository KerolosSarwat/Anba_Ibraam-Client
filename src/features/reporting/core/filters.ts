import { formatDate, latinDigits } from '../../../lib/format'
import { ReportError } from './errors'
import { isIsoDate } from './dates'
import type { AppliedFilter } from './model'

export type Option = { value: string; label: string }

/** مصادر خيارات تُحمّل من قاعدة البيانات (تحت RLS) في المرحلة 2 */
export type OptionSource = 'families' | 'servants' | 'areas' | 'assistanceTypes' | 'visitTypes'

type Base = { id: string; label: string; required?: boolean }

export type FilterDefinition = Base & (
  | { type: 'dateRange' }
  | { type: 'select'; options: Option[] | { source: OptionSource } }
  | { type: 'numberRange'; min: number; max: number }
  | { type: 'text'; maxLength?: number }
  /** أقسام اختيارية للتقرير */
  | { type: 'sections'; options: Option[]; defaults: string[] }
)

export type DateRange = { from: string | null; to: string | null }
export type NumberRange = { min: number | null; max: number | null }
export type FilterValue = string | null | DateRange | NumberRange | string[]
export type FilterValues = Record<string, FilterValue>

function emptyValue(d: FilterDefinition): FilterValue {
  switch (d.type) {
    case 'dateRange': return { from: null, to: null }
    case 'numberRange': return { min: null, max: null }
    case 'sections': return [...d.defaults]
    default: return null
  }
}

/** القيم الافتراضية، وتستخدم أيضًا لزر "إعادة الضبط" */
export const defaultFilters = (definitions: FilterDefinition[]): FilterValues =>
  Object.fromEntries(definitions.map((d) => [d.id, emptyValue(d)]))

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const blank = (v: unknown) => v === null || v === undefined || (typeof v === 'string' && !v.trim())
class Invalid extends Error {}

function parseOne(d: FilterDefinition, raw: unknown): FilterValue {
  switch (d.type) {
    case 'dateRange': {
      const r = isRecord(raw) ? raw : {}
      const read = (v: unknown) => {
        if (blank(v)) return null
        if (typeof v !== 'string' || !isIsoDate(v)) throw new Invalid('تاريخ غير صحيح')
        return v
      }
      const range = { from: read(r.from), to: read(r.to) }
      if (range.from && range.to && range.from > range.to) throw new Invalid('تاريخ البداية بعد تاريخ النهاية')
      if (d.required && (!range.from || !range.to)) throw new Invalid('حدد بداية الفترة ونهايتها')
      return range
    }
    case 'numberRange': {
      const r = isRecord(raw) ? raw : {}
      const read = (v: unknown) => {
        if (blank(v)) return null
        const n = Number(latinDigits(String(v).trim()))
        if (!Number.isInteger(n) || n < d.min || n > d.max) throw new Invalid(`أدخل رقمًا صحيحًا من ${d.min} إلى ${d.max}`)
        return n
      }
      const range = { min: read(r.min), max: read(r.max) }
      if (range.min !== null && range.max !== null && range.min > range.max) throw new Invalid('الحد الأدنى أكبر من الأقصى')
      if (d.required && range.min === null && range.max === null) throw new Invalid('هذا الفلتر مطلوب')
      return range
    }
    case 'sections': {
      const list = Array.isArray(raw) ? raw : d.defaults
      if (!list.every((v) => d.options.some((o) => o.value === v))) throw new Invalid('قسم غير معروف')
      if (d.required && !list.length) throw new Invalid('اختر قسمًا واحدًا على الأقل')
      // ترتيب ثابت حسب التعريف وبلا تكرار
      return d.options.map((o) => o.value).filter((v) => list.includes(v))
    }
    default: {
      if (!blank(raw) && typeof raw !== 'string') throw new Invalid('قيمة غير صحيحة')
      const value = blank(raw) ? null : (raw as string).trim()
      if (d.required && !value) throw new Invalid('هذا الفلتر مطلوب')
      if (d.type === 'text' && value && value.length > (d.maxLength ?? 100)) throw new Invalid('النص أطول من المسموح')
      // خيارات قاعدة البيانات تحميها RLS؛ الثابتة تُتحقق هنا
      if (d.type === 'select' && value && Array.isArray(d.options) && !d.options.some((o) => o.value === value))
        throw new Invalid('اختيار غير معروف')
      return value
    }
  }
}

/** يتحقق من كل الفلاتر ويرفض أي مفتاح غير معرف للتقرير */
export function parseFilters(definitions: FilterDefinition[], raw: Record<string, unknown>): FilterValues {
  const fields: Record<string, string> = {}
  const values: FilterValues = {}
  for (const key of Object.keys(raw))
    if (!definitions.some((d) => d.id === key)) fields[key] = 'فلتر غير معروف لهذا التقرير'
  for (const d of definitions) {
    try {
      values[d.id] = parseOne(d, raw[d.id])
    } catch (error) {
      if (!(error instanceof Invalid)) throw error
      fields[d.id] = error.message
    }
  }
  if (Object.keys(fields).length) throw new ReportError('invalid-filters', { fields })
  return values
}

// قارئات آمنة النوع لمزودي البيانات
export const textFilter = (v: FilterValues, id: string) => (typeof v[id] === 'string' ? (v[id] as string) : null)
export const dateRangeFilter = (v: FilterValues, id: string): DateRange => {
  const x = v[id]
  return isRecord(x) && 'from' in x ? (x as DateRange) : { from: null, to: null }
}
export const numberRangeFilter = (v: FilterValues, id: string): NumberRange => {
  const x = v[id]
  return isRecord(x) && 'min' in x ? (x as NumberRange) : { min: null, max: null }
}
export const sectionsFilter = (v: FilterValues, id: string) => (Array.isArray(v[id]) ? (v[id] as string[]) : [])

/** وصف الفلاتر المطبقة ليظهر داخل المستند */
export function describeFilters(
  definitions: FilterDefinition[], values: FilterValues,
  sourceLabel: (source: OptionSource, value: string) => string | undefined = () => undefined,
): AppliedFilter[] {
  return definitions.flatMap((d): AppliedFilter[] => {
    const entry = (value: string) => [{ label: d.label, value }]
    switch (d.type) {
      case 'dateRange': {
        const { from, to } = dateRangeFilter(values, d.id)
        if (!from && !to) return []
        return entry([from && `من ${formatDate(from)}`, to && `إلى ${formatDate(to)}`].filter(Boolean).join(' '))
      }
      case 'numberRange': {
        const { min, max } = numberRangeFilter(values, d.id)
        if (min === null && max === null) return []
        return entry([min !== null && `من ${min}`, max !== null && `إلى ${max}`].filter(Boolean).join(' '))
      }
      case 'sections': {
        const chosen = sectionsFilter(values, d.id)
        return entry(d.options.filter((o) => chosen.includes(o.value)).map((o) => o.label).join('، ') || 'لا شيء')
      }
      default: {
        const value = textFilter(values, d.id)
        if (!value) return []
        if (d.type === 'text') return entry(value)
        const label = Array.isArray(d.options)
          ? d.options.find((o) => o.value === value)?.label
          : sourceLabel(d.options.source, value)
        return entry(label ?? 'قيمة محددة')
      }
    }
  })
}
