import { db } from '../../lib/supabase'
import { ROLES, type Role } from '../../types/roles'

/** السلوك "مغلق عند الخطأ": أي نقص في الملف أو الدور يمنع الدخول. */
export type Access =
  | { status: 'ok'; fullName: string; role: Role }
  | { status: 'inactive' }
  | { status: 'no-profile' }
  | { status: 'no-role' }

export async function loadAccess(userId: string): Promise<Access> {
  const [profile, roles] = await Promise.all([
    db().from('profiles').select('*').eq('id', userId).maybeSingle(),
    db().from('user_roles').select('*').eq('user_id', userId),
  ])
  if (profile.error) throw profile.error
  if (!profile.data) return { status: 'no-profile' }
  if (profile.data.is_active !== true) return { status: 'inactive' }
  if (roles.error) throw roles.error

  // ROLES مرتبة من الأعلى صلاحية إلى الأقل
  const role = ROLES.find((r) => roles.data.some((row) => row.role === r))
  if (!role) return { status: 'no-role' }

  return { status: 'ok', fullName: profile.data.full_name as string, role }
}
