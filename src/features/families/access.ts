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
  const groupMembers = useTable('servant_group_members', { servant_id: user.id }, user.role === 'supervisor')
  const groupAssignments = useTable('family_group_assignments', { unassigned_at: null }, user.role === 'supervisor')
  const mine = useTable('family_assignments', { servant_id: user.id, unassigned_at: null }, user.role === 'servant')
  const groupIds = new Set((groupMembers.data ?? []).map((m) => m.group_id))
  return (familyId: string) => user.role === 'admin'
    || (user.role === 'supervisor' && !!groupAssignments.data?.some((a) => a.family_id === familyId && groupIds.has(a.group_id)))
    || (user.role === 'servant' && !!mine.data?.some((a) => a.family_id === familyId))
}
