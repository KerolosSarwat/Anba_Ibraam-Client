import type { Field, FormValues, OutputValues } from '../../components/ui/fields'
import { FormDialog } from '../../components/ui/FormDialog'
import { insertRow, touched, updateRow, useSave } from '../../lib/data'
import type { Education, Employment } from '../../types/db'
import { INSTITUTION, STAGE } from '../../types/labels'
import { withCurrent } from './options'

const type = (v: FormValues) => String(v.institution_type)
const atSchool = (v: FormValues) => !['', 'university', 'institute', 'none'].includes(type(v))
const higher = (v: FormValues) => !['', 'school', 'nursery', 'none'].includes(type(v))
const studying = (v: FormValues) => !['', 'none'].includes(type(v))

export function EducationForm({ memberId, record, onClose }: { memberId: string; record?: Education; onClose: () => void }) {
  const save = useSave(async (v: OutputValues) => {
    if (record) await updateRow('education_records', record.id, { ...v, ...touched() })
    else await insertRow('education_records', { ...v, member_id: memberId })
    onClose()
  })
  const fields: Field[] = [
    { name: 'institution_type', label: 'نوع المؤسسة التعليمية', type: 'select', required: true, options: withCurrent(INSTITUTION, record?.institution_type) },
    { name: 'academic_year', label: 'العام الدراسي', showIf: studying, hint: 'مثال: 2026/2027' },
    { name: 'education_stage', label: 'المرحلة', type: 'select', options: withCurrent(STAGE, record?.education_stage), showIf: atSchool },
    { name: 'school_name', label: 'اسم المدرسة / الحضانة', showIf: atSchool },
    { name: 'university_name', label: 'اسم الجامعة / المعهد', showIf: higher },
    { name: 'faculty', label: 'الكلية', showIf: higher },
    { name: 'department', label: 'القسم', showIf: higher },
    { name: 'grade', label: 'الصف / الفرقة', showIf: studying },
    { name: 'class_section', label: 'الفصل', showIf: atSchool },
    { name: 'needs_study_assistance', label: 'يحتاج مساعدة دراسية', type: 'checkbox' },
    { name: 'study_assistance_notes', label: 'تفاصيل الاحتياج الدراسي', type: 'textarea', showIf: (v) => !!v.needs_study_assistance },
    { name: 'notes', label: 'ملاحظات', type: 'textarea' },
  ]
  return <FormDialog title={record ? 'تعديل سجل دراسي' : 'إضافة سجل دراسي'} fields={fields} initial={record}
    pending={save.isPending} onClose={onClose} onSubmit={(v) => save.mutate(v)} />
}

export function EmploymentForm({ memberId, record, onClose }: { memberId: string; record?: Employment; onClose: () => void }) {
  const save = useSave(async (v: OutputValues) => {
    if (record) await updateRow('employment_records', record.id, { ...v, ...touched() })
    else await insertRow('employment_records', { ...v, member_id: memberId })
    onClose()
  })
  const employed = (v: FormValues) => !!v.is_employed
  const fields: Field[] = [
    { name: 'is_employed', label: 'يعمل', type: 'checkbox' },
    { name: 'job_title', label: 'الوظيفة', showIf: employed },
    { name: 'employer', label: 'جهة العمل', showIf: employed },
    { name: 'monthly_income', label: 'الدخل الشهري', type: 'number', showIf: employed },
    { name: 'other_income', label: 'دخل شهري آخر (معاش، إعانة...)', type: 'number' },
    { name: 'currency', label: 'العملة', required: true },
    { name: 'notes', label: 'ملاحظات', type: 'textarea' },
  ]
  return <FormDialog title={record ? 'تعديل بيانات العمل والدخل' : 'إضافة بيانات العمل والدخل'} fields={fields}
    initial={record ?? { currency: 'EGP' }} pending={save.isPending} onClose={onClose} onSubmit={(v) => save.mutate(v)} />
}
