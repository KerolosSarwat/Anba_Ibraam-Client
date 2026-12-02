import { formatDate, money, num } from '../../../lib/format'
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
