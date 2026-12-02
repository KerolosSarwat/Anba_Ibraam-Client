import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import type { Field, OutputValues } from '../../components/ui/fields'
import { FormDialog } from '../../components/ui/FormDialog'
import { deleteRow, insertRow, updateRow, useSave, useTable } from '../../lib/data'
import { byId, servantName } from '../../lib/domain'
import { UserError } from '../../lib/errors'
import { latinDigits, today } from '../../lib/format'
import type { Assistance, AssistanceItem } from '../../types/db'
import { useServantOptions } from '../admin/servants'
import { useCurrentUser } from '../auth/context'
import { useIsManager } from '../families/access'
import { familyField } from '../families/FamilySelectField'

type Item = { key: string; id?: string; item_name: string; quantity: string; unit: string; description: string }
class PartialSave extends UserError {}

const toItem = (i: AssistanceItem): Item => ({
  key: i.id, id: i.id, item_name: i.item_name, quantity: i.quantity == null ? '' : String(i.quantity), unit: i.unit ?? '', description: i.description ?? '',
})
const filled = (i: Item) => !!(i.item_name.trim() || i.quantity.trim() || i.unit.trim() || i.description.trim())

function itemValues(i: Item) {
  const q = latinDigits(i.quantity.trim())
  return { item_name: i.item_name.trim(), quantity: q ? Number(q) : null, unit: i.unit.trim() || null, description: i.description.trim() || null }
}

function ItemsEditor({ items, onChange }: { items: Item[]; onChange: (items: Item[]) => void }) {
  const INPUT = 'min-h-11 w-full rounded-lg border border-slate-300 px-2 text-sm'
  const COLUMNS = [['item_name', 'اسم الصنف'], ['quantity', 'الكمية'], ['unit', 'الوحدة'], ['description', 'وصف']] as const
  return (
    <fieldset className="grid gap-2 rounded-lg border border-slate-200 p-3">
      <legend className="px-1 text-sm font-bold">تفاصيل المواد (للمساعدات العينية)</legend>
      {items.map((item) => (
        <div key={item.key} className="grid grid-cols-2 gap-2 border-b border-slate-100 pb-2 sm:grid-cols-[2fr_1fr_1fr_2fr_auto]">
          {COLUMNS.map(([k, text]) => (
            <input key={k} className={INPUT} placeholder={text} aria-label={text} value={item[k]}
              onChange={(e) => onChange(items.map((x) => (x.key === item.key ? { ...x, [k]: e.target.value } : x)))} />
          ))}
          <Button variant="secondary" onClick={() => onChange(items.filter((x) => x.key !== item.key))}>حذف</Button>
        </div>
      ))}
      <Button variant="secondary" className="justify-self-start"
        onClick={() => onChange([...items, { key: crypto.randomUUID(), item_name: '', quantity: '', unit: '', description: '' }])}>
        إضافة صنف
      </Button>
    </fieldset>
  )
}

type Props = { familyId?: string; record?: Assistance; onClose: () => void }

export function AssistanceForm(props: Props) {
  // يجب تحميل الأصناف الحالية قبل التعديل حتى لا تُحذف بالخطأ
  const items = useTable('assistance_items', { assistance_record_id: props.record?.id ?? '' }, !!props.record)
  if (props.record && !items.data) return null
  return <Inner {...props} existing={props.record ? items.data! : []} />
}

function Inner({ familyId, record, existing, onClose }: Props & { existing: AssistanceItem[] }) {
  const user = useCurrentUser()
  const manager = useIsManager()
  const families = useTable('families')
  const members = useTable('family_members', familyId ? { family_id: familyId } : {})
  const types = useTable('assistance_types')
  const profiles = useTable('profiles')
  const servants = useServantOptions(record?.delivered_by)
  const [items, setItems] = useState<Item[]>(() => existing.map(toItem))

  const save = useSave(async (v: OutputValues) => {
    const used = items.filter(filled)
    if (used.some((i) => !i.item_name.trim())) throw new UserError('أدخل اسم كل صنف.')
    if (used.some((i) => { const n = itemValues(i).quantity; return n !== null && !(n >= 0) })) throw new UserError('كمية الصنف يجب أن تكون رقمًا غير سالب.')
    const saved = record
      ? await updateRow('assistance_records', record.id, v)
      : (await insertRow('assistance_records', { ...v, created_by: user.id }))[0]
    try {
      const fresh = used.filter((i) => !i.id)
      if (fresh.length) await insertRow('assistance_items', fresh.map((i) => ({ ...itemValues(i), assistance_record_id: saved.id })))
      for (const i of used) if (i.id) await updateRow('assistance_items', i.id, itemValues(i))
      for (const old of existing) if (!used.some((i) => i.id === old.id)) await deleteRow('assistance_items', old.id)
    } catch {
      throw new PartialSave('حُفظت المساعدة لكن تعذر حفظ بعض الأصناف. افتح «تعديل» وراجعها، ولا تُضف المساعدة مرة أخرى.')
    }
    onClose()
  })

  if (!families.data || !members.data || !types.data || !servants.ready) return null
  const delivererOptions = manager ? servants.options : [
    { value: user.id, label: user.fullName },
    ...(record?.delivered_by && record.delivered_by !== user.id ? [{ value: record.delivered_by, label: servantName(byId(profiles.data), record.delivered_by) }] : []),
  ]
  const fields: Field[] = [
    familyField(families.data.filter((f) => !familyId || f.id === familyId)),
    {
      name: 'member_id', label: 'الفرد المستفيد (اختياري)', type: 'select',
      options: (v) => members.data!.filter((m) => m.family_id === v.family_id).map((m) => ({ value: m.id, label: m.full_name })),
    },
    {
      name: 'assistance_type_id', label: 'نوع المساعدة', type: 'select', required: true,
      options: types.data.filter((t) => t.is_active || t.id === record?.assistance_type_id).map((t) => ({ value: t.id, label: t.name })),
    },
    { name: 'assistance_date', label: 'التاريخ', type: 'date', required: true },
    { name: 'monetary_value', label: 'القيمة المالية', type: 'number' },
    { name: 'currency', label: 'العملة', required: true },
    { name: 'quantity', label: 'الكمية', type: 'number' },
    { name: 'delivered_by', label: 'قام بالتسليم', type: 'select', options: delivererOptions },
    { name: 'source', label: 'المصدر' },
    { name: 'description', label: 'الوصف', type: 'textarea' },
    { name: 'notes', label: 'ملاحظات', type: 'textarea' },
  ]
  return (
    <FormDialog title={record ? 'تعديل مساعدة' : 'إضافة مساعدة'} fields={fields}
      initial={record ?? { family_id: familyId, assistance_date: today(), currency: 'EGP', delivered_by: user.id }}
      pending={save.isPending} onClose={onClose}
      onSubmit={(v) => save.mutate(v, { onError: (e) => e instanceof PartialSave && onClose() })}>
      {() => <ItemsEditor items={items} onChange={setItems} />}
    </FormDialog>
  )
}
