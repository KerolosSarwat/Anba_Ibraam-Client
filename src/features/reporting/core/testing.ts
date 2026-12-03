/** أدوات للاختبارات فقط — لا يستوردها أي كود إنتاجي */
import type { PageRequest, RowSource } from './query'

export function memorySource(rows: Record<string, unknown>[], cap = 1000) {
  const requests: { request: PageRequest; from: number; to: number }[] = []
  const source: RowSource = {
    async page(request, from, to) {
      requests.push({ request, from, to })
      const matching = rows.filter((row) => request.where.every((c) => {
        const v = row[c.column] as string | number | null | undefined
        switch (c.op) {
          case 'in': return c.value.includes(v as string)
          case 'eq': return v === c.value
          case 'isNull': return v === null || v === undefined
          case 'gte': return v != null && v >= c.value
          case 'lte': return v != null && v <= c.value
          case 'lt': return v != null && v < c.value
        }
      }))
      return { rows: matching.slice(from, Math.min(to + 1, from + cap)), count: matching.length }
    },
  }
  return { source, requests }
}

export const ids = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `id-${i}` }))
