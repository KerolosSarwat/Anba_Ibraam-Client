import type { Field, OutputValues } from '../../components/ui/fields'
import { FormDialog } from '../../components/ui/FormDialog'
import { insertRow, touched, updateRow, useSave } from '../../lib/data'
import type { Family } from '../../types/db'
import { useCurrentUser } from '../auth/context'

const fields: Field[] = [
  { name: 'display_name', label: 'اسم الأسرة', required: true },
  { name: 'area', label: 'المنطقة' },
  { name: 'address', label: 'العنوان', wide: true },
  { name: 'notes', label: 'ملاحظات', type: 'textarea' },
  { name: 'is_active', label: 'أسرة نشطة', type: 'checkbox' },
]

export function FamilyForm({ family, onClose, onSaved }: { family?: Family; onClose: () => void; onSaved?: (f: Family) => void }) {
  const user = useCurrentUser()
  // family_code لا يُرسل أبدًا: يولده trigger في قاعدة البيانات
  const save = useSave(async (v: OutputValues) => {
    const saved = family
      ? await updateRow('families', family.id, { ...v, ...touched() })
      : (await insertRow('families', { ...v, created_by: user.id }))[0]
    onClose()
    onSaved?.(saved)
  })
  return <FormDialog title={family ? 'تعديل بيانات الأسرة' : 'إضافة أسرة'} fields={fields} initial={family ?? { is_active: true }}
    pending={save.isPending} onClose={onClose} onSubmit={(v) => save.mutate(v)} />
}
