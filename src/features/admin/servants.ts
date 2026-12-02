import { useTable } from '../../lib/data'
import { useCurrentUser } from '../auth/context'

/** المستخدمون النشطون، مع الإبقاء على القيمة الحالية حتى لو أصبحت غير نشطة */
export function useServantOptions(current?: string | null) {
  const user = useCurrentUser()
  const profiles = useTable('profiles')
  const options = (profiles.data ?? []).filter((p) => p.is_active || p.id === current)
    .map((p) => ({ value: p.id, label: p.full_name }))
  if (!options.some((o) => o.value === user.id)) options.push({ value: user.id, label: user.fullName })
  if (current && !options.some((o) => o.value === current)) options.push({ value: current, label: 'خادم آخر' })
  return { ready: !profiles.isPending, options: options.sort((a, b) => a.label.localeCompare(b.label, 'ar')) }
}
