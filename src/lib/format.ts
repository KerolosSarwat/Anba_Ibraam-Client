import { differenceInYears, format, isValid, parseISO, startOfMonth } from 'date-fns'

export const today = () => format(new Date(), 'yyyy-MM-dd')
export const monthStart = () => format(startOfMonth(new Date()), 'yyyy-MM-dd')

export function formatDate(value: string | null | undefined) {
  if (!value) return '—'
  const d = parseISO(value)
  return isValid(d) ? format(d, 'dd/MM/yyyy') : value
}

/** السن يُحسب دائمًا من تاريخ الميلاد ولا يُخزن */
export function ageFrom(birthDate: string | null | undefined, now = new Date()): number | null {
  if (!birthDate) return null
  const d = parseISO(birthDate)
  if (!isValid(d) || d > now) return null
  return differenceInYears(now, d)
}

export const num = (n: number) => n.toLocaleString('ar-EG', { maximumFractionDigits: 2 })

const CURRENCY: Record<string, string> = { EGP: 'ج.م' }
export const money = (n: number, currency = 'EGP') => `${num(n)} ${CURRENCY[currency] ?? currency}`

/** جمع المبالغ لكل عملة على حدة */
export function sumByCurrency(rows: { amount: number | null; currency: string }[]) {
  const totals = new Map<string, number>()
  for (const r of rows)
    if (r.amount != null) totals.set(r.currency, (totals.get(r.currency) ?? 0) + Number(r.amount))
  return totals
}
export const totalsText = (totals: Map<string, number>) =>
  totals.size ? [...totals].map(([c, n]) => money(n, c)).join(' + ') : money(0)

/** تحويل الأرقام العربية/الفارسية إلى لاتينية */
export const latinDigits = (s: string) =>
  s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0))

/** توحيد النص العربي للبحث */
export const normalize = (s: string) =>
  latinDigits(s).toLowerCase().replace(/[ً-ٟـ]/g, '').replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim()

export function matches(search: string, ...fields: (string | null | undefined)[]) {
  const q = normalize(search)
  return !q || fields.some((f) => f && normalize(f).includes(q))
}

export const inRange = (date: string, from: string, to: string) => (!from || date >= from) && (!to || date <= to)
export const unique = (values: (string | null)[]) =>
  [...new Set(values.filter((v): v is string => !!v))].sort((a, b) => a.localeCompare(b, 'ar'))
