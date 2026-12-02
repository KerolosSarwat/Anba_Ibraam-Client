import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useToast } from '../components/ui/toast-context'
import type { Tables } from '../types/db'
import { errorMessage, UserError } from './errors'
import { db } from './supabase'

export type Table = keyof Tables
/** قيمة مفردة = مساواة، مصفوفة = in، null = is null */
export type Filters = Record<string, string | boolean | null | string[]>

const PAGE = 1000

const KEYS: Partial<Record<Table, string[]>> = { user_roles: ['user_id', 'role'] }

/** يقرأ كل الصفوف المسموح بها (يتجاوز حد الصفوف في الطلب الواحد). RLS تحدد النتيجة. */
export async function fetchAll<T extends Table>(table: T, filters: Filters = {}): Promise<Tables[T][]> {
  if (Object.values(filters).some((v) => Array.isArray(v) && !v.length)) return []
  const rows: Tables[T][] = []
  for (;;) {
    let q = db().from(table).select('*', { count: 'exact' })
    for (const [column, v] of Object.entries(filters))
      q = Array.isArray(v) ? q.in(column, v) : v === null ? q.is(column, null) : q.eq(column, v)
    // ترتيب ثابت حتى لا تتكرر أو تضيع صفوف بين الصفحات
    for (const key of KEYS[table] ?? ['id']) q = q.order(key)
    const { data, error, count } = await q.range(rows.length, rows.length + PAGE - 1)
    if (error) throw error
    rows.push(...(data as Tables[T][]))
    if (!data.length || rows.length >= (count ?? 0)) return rows
  }
}

export function useTable<T extends Table>(table: T, filters: Filters = {}, enabled = true) {
  return useQuery({
    queryKey: ['table', table, filters],
    queryFn: () => fetchAll(table, filters),
    enabled,
    // قوائم المعرفات تتغير عند إضافة فرد: نبقي البيانات السابقة بدل إعادة تحميل الصفحة
    placeholderData: Object.values(filters).some(Array.isArray) ? keepPreviousData : undefined,
  })
}

export async function insertRow<T extends Table>(table: T, values: object | object[]): Promise<Tables[T][]> {
  const { data, error } = await db().from(table).insert(values).select()
  if (error) throw error
  return data as Tables[T][]
}

export async function updateRow<T extends Table>(table: T, id: string, values: object): Promise<Tables[T]> {
  const { data, error } = await db().from(table).update(values).eq('id', id).select().single()
  if (error) throw error
  return data as Tables[T]
}

export async function deleteRow(table: Table, id: string) {
  const { data, error } = await db().from(table).delete().eq('id', id).select()
  if (error) throw error
  if (!data.length) throw new UserError('لم يتم الحذف. ربما ليست لديك صلاحية.')
}

/** لا يوجد trigger لتحديث updated_at، لذلك يرسله التطبيق */
export const touched = () => ({ updated_at: new Date().toISOString() })

/** تنفيذ عملية كتابة مع Toast وتحديث البيانات */
export function useSave<V>(action: (value: V) => Promise<unknown>, success = 'تم الحفظ') {
  const queryClient = useQueryClient()
  const toast = useToast()
  return useMutation({
    mutationFn: action,
    onSuccess: () => toast(success),
    onError: (error) => toast(errorMessage(error), 'error'),
    // حتى عند الفشل: قد تكون العملية نُفذت جزئيًا
    onSettled: () => queryClient.invalidateQueries(),
  })
}
