import { useTable } from '../../lib/data'
import { MANAGERS, VISIT_REVIEWERS } from '../../types/roles'
import { useCurrentUser } from '../auth/context'

export function useIsManager() {
  return MANAGERS.includes(useCurrentUser().role)
}

export function useCanReviewVisits() {
  return VISIT_REVIEWERS.includes(useCurrentUser().role)
}

/** يطابق سياسة members_update: مسؤول أو خادم بإسناد نشط. للتنظيم فقط، والحماية في RLS. */
export function useCanEditMembers() {
  const user = useCurrentUser()
  const manager = useIsManager()
  const mine = useTable('family_assignments', { servant_id: user.id, unassigned_at: null }, !manager)
  return (familyId: string) => manager || !!mine.data?.some((a) => a.family_id === familyId)
}
