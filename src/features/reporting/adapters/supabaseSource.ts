import type { SupabaseClient } from '@supabase/supabase-js'
import { db } from '../../../lib/supabase'
import type { RowSource } from '../core/query'

/** يستخدم نفس عميل التطبيق (المفتاح العام وجلسة المستخدم) فتطبق RLS على كل طلب */
export function createSupabaseSource(client: () => SupabaseClient = db): RowSource {
  return {
    async page({ table, columns, where }, from, to, signal) {
      let q = client().from(table).select(columns.join(','), { count: 'exact' })
      for (const c of where) {
        switch (c.op) {
          case 'in': q = q.in(c.column, c.value); break
          case 'isNull': q = q.is(c.column, null); break
          case 'eq': q = q.eq(c.column, c.value); break
          default: q = q.filter(c.column, c.op, c.value)
        }
      }
      let ordered = q.order('id').range(from, to)
      if (signal) ordered = ordered.abortSignal(signal)
      const { data, error, count } = await ordered
      if (error) throw error
      return { rows: data as unknown as Record<string, unknown>[], count }
    },
  }
}
