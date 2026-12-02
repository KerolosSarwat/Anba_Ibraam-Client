import { useQuery } from '@tanstack/react-query'
import type { Field, OutputValues } from '../../components/ui/fields'
import { FormDialog } from '../../components/ui/FormDialog'
import { insertRow, touched, updateRow, useSave, useTable } from '../../lib/data'
import { ageFrom, formatDate, latinDigits, num, today } from '../../lib/format'
import { nationalIdBirthDate } from '../../lib/nid'
import { db } from '../../lib/supabase'
import type { Member } from '../../types/db'
import { GENDER, LIFE, MARITAL, RELATIONSHIP, toOptions } from '../../types/labels'
import { withCurrent } from './options'

/** منطق قاعدة البيانات هو المرجع؛ المعاينة المحلية احتياطية إذا تعذر استدعاء الدالة */
async function extractBirthDate(nid: string): Promise<string | null> {
  const { data, error } = await db().rpc('egyptian_national_id_birthdate', { nid })
  return error ? nationalIdBirthDate(nid) : (data as string | null)
}

function BirthPreview({ nid, manual }: { nid: string; manual: string }) {
  const id = latinDigits(nid.trim())
  const complete = /^\d{14}$/.test(id)
  const extracted = useQuery({ queryKey: ['nid', id], queryFn: () => extractBirthDate(id), enabled: complete })
  const date = (complete && extracted.data) || manual
  const age = ageFrom(date)
  return (
    <div aria-live="polite" className="grid gap-1 rounded-lg bg-brand-50 p-3 text-sm">
      {complete && !extracted.isPending && (
        extracted.data
          ? <p>تاريخ الميلاد المستخرج من الرقم القومي: <b><bdi>{formatDate(extracted.data)}</bdi></b></p>
          : <p className="text-amber-800">تعذر استخراج تاريخ ميلاد من هذا الرقم. أدخل التاريخ يدويًا.</p>
      )}
      {extracted.data && manual && manual !== extracted.data && (
        <p className="text-amber-800">التاريخ المدخل يدويًا مختلف. عند إضافة الرقم أو تغييره تعتمد قاعدة البيانات التاريخ المستخرج.</p>
      )}
      <p>السن: <b>{age === null ? '—' : `${num(age)} سنة`}</b></p>
    </div>
  )
}

const fieldsFor = (m?: Member): Field[] => [
  { name: 'full_name', label: 'الاسم بالكامل', required: true, wide: true },
  {
    name: 'national_id', label: 'الرقم القومي (اختياري)', type: 'tel',
    validate: (v) => (/^\d{14}$/.test(latinDigits(v)) ? null : 'الرقم القومي يجب أن يكون 14 رقمًا'),
  },
  {
    name: 'birth_date', label: 'تاريخ الميلاد', type: 'date', hint: 'يمكن تركه فارغًا إذا كان الرقم القومي صحيحًا.',
    validate: (v) => (v > today() ? 'تاريخ الميلاد في المستقبل' : null),
  },
  { name: 'gender', label: 'الجنس', type: 'select', required: true, options: toOptions(GENDER) },
  { name: 'relationship', label: 'صلة القرابة', type: 'select', required: true, options: toOptions(RELATIONSHIP) },
  { name: 'relationship_note', label: 'توضيح صلة القرابة', required: true, showIf: (v) => v.relationship === 'other' },
  { name: 'is_head_of_family', label: 'رب الأسرة', type: 'checkbox' },
  { name: 'marital_status', label: 'الحالة الاجتماعية', type: 'select', options: withCurrent(MARITAL, m?.marital_status) },
  { name: 'life_status', label: 'الحالة', type: 'select', required: true, options: toOptions(LIFE) },
  { name: 'phone', label: 'الموبايل', type: 'tel' },
  { name: 'lives_with_family', label: 'يقيم مع الأسرة', type: 'checkbox' },
  { name: 'notes', label: 'ملاحظات', type: 'textarea' },
]

export function MemberForm({ familyId, member, onClose }: { familyId: string; member?: Member; onClose: () => void }) {
  const family = useTable('family_members', { family_id: familyId })
  const head = family.data?.find((m) => m.is_head_of_family && m.id !== member?.id)

  const save = useSave(async (values: OutputValues) => {
    const { national_id, ...rest } = values
    const nidChanged = !member || national_id !== member.national_id
    // لا نرسل الرقم القومي إذا لم يتغير حتى لا يستبدل الـ trigger تاريخًا عُدّل يدويًا
    const payload = nidChanged ? { ...rest, national_id } : rest
    const takeHead = values.is_head_of_family && head
    if (takeHead) await updateRow('family_members', head.id, { is_head_of_family: false, ...touched() })
    let saved: Member
    try {
      saved = member
        ? await updateRow('family_members', member.id, { ...payload, ...touched() })
        : (await insertRow('family_members', { ...payload, family_id: familyId }))[0]
    } catch (error) {
      if (takeHead) await updateRow('family_members', head.id, { is_head_of_family: true }).catch(() => {})
      throw error
    }
    // إذا لم يكن الرقم صالحًا نحافظ على التاريخ اليدوي ولا نعتمد تاريخًا مستخرجًا خاطئًا
    if (nidChanged && typeof national_id === 'string' && saved.birth_date !== values.birth_date
      && !(await extractBirthDate(national_id))) {
      await updateRow('family_members', saved.id, { birth_date: values.birth_date })
    }
    onClose()
  })

  return (
    <FormDialog title={member ? 'تعديل بيانات فرد' : 'إضافة فرد'} fields={fieldsFor(member)}
      initial={member ?? { gender: 'unspecified', life_status: 'living', lives_with_family: true }}
      pending={save.isPending || family.isPending} onClose={onClose} onSubmit={(v) => save.mutate(v)}>
      {(v) => (
        <div className="grid gap-2">
          <BirthPreview nid={String(v.national_id)} manual={String(v.birth_date)} />
          {v.is_head_of_family && head && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
              سيتم نقل صفة رب الأسرة من «{head.full_name}» إلى هذا الفرد.
            </p>
          )}
        </div>
      )}
    </FormDialog>
  )
}
