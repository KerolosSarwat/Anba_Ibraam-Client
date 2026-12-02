import { sumByCurrency } from '../../lib/format'
import type { Assistance, AssistanceType } from '../../types/db'

const amounts = (rows: Assistance[]) => sumByCurrency(rows.map((r) => ({ amount: r.monetary_value, currency: r.currency })))

export function summarize(rows: Assistance[], types: AssistanceType[]) {
  const byType = types.map((t) => {
    const mine = rows.filter((r) => r.assistance_type_id === t.id)
    return { id: t.id, name: t.name, count: mine.length, totals: amounts(mine) }
  }).filter((t) => t.count).sort((a, b) => b.count - a.count)
  return { total: amounts(rows), byType }
}
