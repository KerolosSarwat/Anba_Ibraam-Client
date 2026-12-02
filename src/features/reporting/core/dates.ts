import { isValid, parseISO } from 'date-fns'

export const SERVICE_TIME_ZONE = 'Africa/Cairo'

export function isIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const d = parseISO(value)
  return isValid(d) && d.getDate() === Number(value.slice(8))
}

const parts = new Intl.DateTimeFormat('en-CA', {
  timeZone: SERVICE_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
})

/** يوم القاهرة (yyyy-MM-dd) المقابل لطابع زمني timestamptz */
export const cairoDate = (timestamp: string | Date) => parts.format(new Date(timestamp))

/** أول لحظة UTC تنتمي ليوم القاهرة المطلوب (تراعي التوقيت الصيفي) */
function startOfCairoDay(date: string): Date {
  const utcMidnight = Date.parse(`${date}T00:00:00Z`)
  // القاهرة بين UTC+2 وUTC+3: نبحث من الأبكر
  for (let hours = 4; hours >= 0; hours--) {
    const candidate = new Date(utcMidnight - hours * 3_600_000)
    if (cairoDate(candidate) === date) return candidate
  }
  return new Date(utcMidnight)
}

function nextDay(date: string) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)
}

/** حدود فلترة عمود timestamptz بأيام القاهرة: gte شاملة وlt غير شاملة */
export function timestampBounds(from: string | null, to: string | null) {
  return {
    gte: from ? startOfCairoDay(from).toISOString() : null,
    lt: to ? startOfCairoDay(nextDay(to)).toISOString() : null,
  }
}
