import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

/** يمنع وضع مفتاح سري في المتصفح بالخطأ. */
function isSecretKey(value: string): boolean {
  if (value.startsWith('sb_secret_')) return true
  const payload = value.split('.')[1]
  if (!payload) return false
  try {
    return JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))).role === 'service_role'
  } catch {
    return false
  }
}

export const configError: string | null =
  !url || !key
    ? 'لم يتم ضبط VITE_SUPABASE_URL و VITE_SUPABASE_PUBLISHABLE_KEY.'
    : isSecretKey(key)
      ? 'المفتاح المستخدم مفتاح سري. استخدم المفتاح العام (publishable) فقط، وقم بتغيير المفتاح السري فورًا.'
      : null

const client: SupabaseClient | null = configError ? null : createClient(url!, key!)

/** يُستخدم فقط بعد التأكد من عدم وجود configError (انظر App). */
export function db(): SupabaseClient {
  if (!client) throw new Error(configError ?? 'Supabase غير مهيأ')
  return client
}
