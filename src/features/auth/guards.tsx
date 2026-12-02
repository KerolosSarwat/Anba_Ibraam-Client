import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { ErrorState, Loading } from '../../components/ui/states'
import { errorMessage } from '../../lib/errors'
import type { Role } from '../../types/roles'
import { useAuth, useCurrentUser } from './context'

const BLOCKED = {
  inactive: 'حسابك غير نشط. تواصل مع مسؤول الخدمة لتفعيله.',
  'no-profile': 'لا يوجد ملف مستخدم لهذا الحساب. تواصل مع مسؤول الخدمة.',
  'no-role': 'لم يتم تحديد دور لهذا الحساب. تواصل مع مسؤول الخدمة.',
}

export function RequireAuth() {
  const { loading, session, access, error, retry, signOut } = useAuth()
  const location = useLocation()

  if (loading) return <Loading full />
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (access?.status === 'ok') return <Outlet />

  return (
    <main className="mx-auto grid min-h-dvh max-w-md place-content-center gap-3 p-4">
      <ErrorState
        message={access ? BLOCKED[access.status] : errorMessage(error)}
        onRetry={retry}
      />
      <Button variant="secondary" onClick={() => void signOut()}>تسجيل الخروج</Button>
    </main>
  )
}

/** لتنظيم الواجهة فقط؛ الحماية الفعلية للبيانات هي RLS. */
export function RequireRole({ roles }: { roles: readonly Role[] }) {
  const { role } = useCurrentUser()
  return roles.includes(role) ? <Outlet /> : <Navigate to="/" replace />
}
