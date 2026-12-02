import type { Session } from '@supabase/supabase-js'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { db } from '../../lib/supabase'
import { loadAccess } from './access'
import { AuthContext } from './context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const userRef = useRef<string | undefined>(undefined)

  useEffect(() => {
    // لا نستدعي Supabase داخل هذا الـ callback لتجنب التعليق (deadlock)
    const { data } = db().auth.onAuthStateChange((_event, next) => {
      const nextId = next?.user.id
      // مسح البيانات المخزنة عند تغير المستخدم حتى لا يرى مستخدم بيانات غيره
      if (userRef.current && userRef.current !== nextId) queryClient.clear()
      userRef.current = nextId
      setSession(next)
    })
    return () => data.subscription.unsubscribe()
  }, [queryClient])

  const userId = session?.user.id
  const access = useQuery({
    queryKey: ['access', userId],
    queryFn: () => loadAccess(userId!),
    enabled: !!userId,
    // إعادة فحص دورية حتى يتوقف الحساب المعطل
    staleTime: 60_000,
    refetchOnWindowFocus: true,
    refetchInterval: 5 * 60_000,
  })

  return (
    <AuthContext.Provider
      value={{
        loading: session === undefined || (!!userId && access.isPending),
        session: session ?? null,
        access: userId ? (access.data ?? null) : null,
        error: access.data ? null : access.error,
        retry: () => void access.refetch(),
        signOut: async () => {
          // scope local: ينهي جلسة هذا الجهاز حتى لو تعذر الاتصال
          await db().auth.signOut({ scope: 'local' })
          queryClient.clear()
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
