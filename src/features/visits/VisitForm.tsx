import type { Field, OutputValues } from '../../components/ui/fields'
import { FormDialog } from '../../components/ui/FormDialog'
import { insertRow, updateRow, useSave, useTable } from '../../lib/data'
import { byId, servantName } from '../../lib/domain'
import { today } from '../../lib/format'
import type { Visit } from '../../types/db'
import { VISIT_TYPE } from '../../types/labels'
import { useCurrentUser } from '../auth/context'
import { useServantOptions } from '../admin/servants'
import { useIsManager } from '../families/access'
import { familyField } from '../families/FamilySelectField'
import { withCurrent } from '../members/options'

export function VisitForm({ familyId, visit, onClose }: { familyId?: string; visit?: Visit; onClose: () => void }) {
  const user = useCurrentUser()
  const manager = useIsManager()
  const families = useTable('families')
  const profiles = useTable('profiles')
  const servants = useServantOptions(visit?.visited_by)
  const save = useSave(async (v: OutputValues) => {
    if (visit) await updateRow('visits', visit.id, v)
    else await insertRow('visits', v)
    onClose()
  })
  if (!families.data || !servants.ready) return null

  // سياسة visits_insert: الخادم يسجل الزيارة باسمه فقط
  const visitorOptions = manager ? servants.options : [
    { value: user.id, label: user.fullName },
    ...(visit && visit.visited_by !== user.id ? [{ value: visit.visited_by, label: servantName(byId(profiles.data), visit.visited_by) }] : []),
  ]
  const fields: Field[] = [
    familyField(families.data.filter((f) => !familyId || f.id === familyId)),
    { name: 'visited_by', label: 'الخادم', type: 'select', required: true, options: visitorOptions },
    { name: 'visit_date', label: 'تاريخ الافتقاد', type: 'date', required: true, validate: (v) => (v > today() ? 'التاريخ في المستقبل' : null) },
    { name: 'visit_type', label: 'نوع الزيارة', type: 'select', required: true, options: withCurrent(VISIT_TYPE, visit?.visit_type) },
    { name: 'persons_met', label: 'من تمت مقابلتهم' },
    { name: 'summary', label: 'ملخص الزيارة', type: 'textarea' },
    { name: 'needs', label: 'الاحتياجات', type: 'textarea' },
    { name: 'notes', label: 'ملاحظات', type: 'textarea' },
  ]
  return <FormDialog title={visit ? 'تعديل زيارة' : 'تسجيل افتقاد'} fields={fields}
    initial={visit ?? { family_id: familyId, visited_by: user.id, visit_date: today(), visit_type: 'home' }}
    pending={save.isPending} onClose={onClose} onSubmit={(v) => save.mutate(v)} />
}
