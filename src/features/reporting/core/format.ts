import { formatDate, money, num } from '../../../lib/format'
import { SERVICE_TIME_ZONE } from './dates'
import type { CellType, CellValue } from './model'

export const NOT_RECORDED = '—'

export const isMoney = (v: CellValue): v is { amount: number; currency: string } => typeof v === 'object' && v !== null

/** تنسيق موحد للمعاينة والطباعة (Excel يستخدم القيم الخام) */
export function formatCell(value: CellValue, type: CellType): string {
  if (value === null || value === '') return NOT_RECORDED
  if (isMoney(value)) return money(value.amount, value.currency)
  if (type === 'date' && typeof value === 'string') return formatDate(value)
  if (typeof value === 'number') return num(value)
  return value
}

const generated = new Intl.DateTimeFormat('ar-EG', {
  timeZone: SERVICE_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
})
/** وقت إنشاء المستند بتوقيت القاهرة */
export const formatGenerated = (iso: string) => generated.format(new Date(iso))

const percent = new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 1 })
/** نسبة من مقام معلن؛ بدون مقام لا نسبة */
export const formatPercent = (count: number, total: number) => (total > 0 ? `${percent.format((count / total) * 100)}٪` : NOT_RECORDED)
