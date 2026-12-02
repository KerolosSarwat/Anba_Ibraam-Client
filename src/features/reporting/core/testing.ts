/** أدوات للاختبارات فقط — لا يستوردها أي كود إنتاجي */
import type { PageRequest, RowSource } from './query'

export function memorySource(rows: Record<string, unknown>[], cap = 1000) {
  const requests: { request: PageRequest; from: number; to: number }[] = []
  const source: RowSource = {
    async page(request, from, to) {
      requests.push({ request, from, to })
      const matching = rows.filter((row) => request.where.every((c) =>
        c.op === 'in' ? c.value.includes(row[c.column] as string) : c.op === 'eq' ? row[c.column] === c.value : true))
      return { rows: matching.slice(from, Math.min(to + 1, from + cap)), count: matching.length }
    },
  }
  return { source, requests }
}

export const ids = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `id-${i}` }))
