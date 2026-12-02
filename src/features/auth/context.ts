import type { Session } from '@supabase/supabase-js'
import { createContext, useContext } from 'react'
import type { Access } from './access'

export type AuthState = {
  loading: boolean
  session: Session | null
  access: Access | null
  error: unknown
  retry: () => void
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthState | null>(null)

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth خارج AuthProvider')
  return ctx
}

/** للصفحات المحمية فقط: يضمن وجود مستخدم نشط له دور. */
export function useCurrentUser() {
  const { session, access } = useAuth()
  if (!session || access?.status !== 'ok') throw new Error('لا يوجد مستخدم مسجل')
  return {
    id: session.user.id,
    email: session.user.email ?? '',
    fullName: access.fullName,
    role: access.role,
  }
}
