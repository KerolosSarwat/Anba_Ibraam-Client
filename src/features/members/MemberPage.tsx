import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { DeleteButton } from '../../components/ui/DeleteButton'
import { Details, LINK, LinkButton, PageHeader, Ready, RowActions } from '../../components/ui/page'
import { EmptyState } from '../../components/ui/states'
import { useTable } from '../../lib/data'
import { ageFrom, formatDate, money, num } from '../../lib/format'
import type { Education, Employment } from '../../types/db'
import { GENDER, INSTITUTION, LIFE, MARITAL, RELATIONSHIP, STAGE, label } from '../../types/labels'
import { MeasurementsHistory } from '../clothing/Measurements'
import { useCanEditMembers } from '../families/access'
import { useCurrentUser } from '../auth/context'
import { MemberForm } from './MemberForm'
import { EducationForm, EmploymentForm } from './RecordForms'

type Dialog = { kind: 'member' } | { kind: 'edu'; record?: Education } | { kind: 'work'; record?: Employment }
const newest = <T extends { created_at: string }>(rows: T[]) => [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at))

export function MemberPage() {
  const { id = '' } = useParams()
  const members = useTable('family_members', { id })
  const education = useTable('education_records', { member_id: id })
  const employment = useTable('employment_records', { member_id: id })
  const canEdit = useCanEditMembers()
  const user = useCurrentUser()
  const readOnly = user.role === 'service_secretary'
  const [dialog, setDialog] = useState<Dialog>()
  const close = () => setDialog(undefined)

  return (
    <Ready queries={[members, education, employment]}>
      {() => {
        const m = members.data![0]
        if (!m) return <EmptyState title="الفرد غير موجود أو ليست لديك صلاحية لعرضه" />
        const age = m.life_status === 'living' ? ageFrom(m.birth_date) : null
        return (
          <div className="grid gap-5">
            <Link to={`/families/${m.family_id}`} className={`${LINK} no-print justify-self-start`}>→ ملف الأسرة</Link>
            <PageHeader title={m.full_name}>
              {canEdit(m.family_id) && <Button onClick={() => setDialog({ kind: 'member' })}>تعديل البيانات</Button>}
            </PageHeader>
            <Details items={[
              ['صلة القرابة', (m.relationship === 'other' && m.relationship_note) || label(RELATIONSHIP, m.relationship)],
              ['رب الأسرة', m.is_head_of_family ? 'نعم' : 'لا'], ['الجنس', label(GENDER, m.gender)],
              ['تاريخ الميلاد', formatDate(m.birth_date)], ['السن', age === null ? '—' : num(age)],
              ['الرقم القومي', m.national_id], ['الحالة الاجتماعية', label(MARITAL, m.marital_status)],
              ['الحالة', label(LIFE, m.life_status)], ['الموبايل', m.phone && <bdi dir="ltr">{m.phone}</bdi>],
              ['يقيم مع الأسرة', m.lives_with_family ? 'نعم' : 'لا'], ['ملاحظات', m.notes],
            ]} />

            <section className="grid gap-3">
              <PageHeader title="الدراسة">{!readOnly && <Button variant="secondary" onClick={() => setDialog({ kind: 'edu' })}>إضافة سجل دراسي</Button>}</PageHeader>
              {!education.data!.length && <EmptyState title="لا توجد سجلات دراسية" />}
              {newest(education.data!).map((e, i) => (
                <div key={e.id} className="grid gap-1">
                  <p className="text-xs font-bold text-slate-500">{i === 0 ? 'السجل الحالي' : 'سجل سابق'}</p>
                  <Details items={[
                    ['نوع المؤسسة', label(INSTITUTION, e.institution_type)], ['العام الدراسي', e.academic_year],
                    ...(e.school_name || e.education_stage ? [['المرحلة', label(STAGE, e.education_stage)], ['المدرسة', e.school_name], ['الفصل', e.class_section]] as [string, string | null][] : []),
                    ...(e.university_name || e.faculty ? [['الجامعة / المعهد', e.university_name], ['الكلية', e.faculty], ['القسم', e.department]] as [string, string | null][] : []),
                    ['الصف / الفرقة', e.grade], ['يحتاج مساعدة دراسية', e.needs_study_assistance ? 'نعم' : 'لا'],
                    ['تفاصيل الاحتياج', e.study_assistance_notes], ['ملاحظات', e.notes],
                  ]} />
                  {!readOnly && <RowActions><LinkButton onClick={() => setDialog({ kind: 'edu', record: e })}>تعديل</LinkButton><DeleteButton table="education_records" id={e.id} what="السجل الدراسي" /></RowActions>}
                </div>
              ))}
            </section>

            <section className="grid gap-3">
              <PageHeader title="العمل والدخل">{!readOnly && <Button variant="secondary" onClick={() => setDialog({ kind: 'work' })}>إضافة بيانات عمل</Button>}</PageHeader>
              {!employment.data!.length && <EmptyState title="لا توجد بيانات عمل" />}
              {newest(employment.data!).map((w, i) => (
                <div key={w.id} className="grid gap-1">
                  <p className="text-xs font-bold text-slate-500">{i === 0 ? 'السجل الحالي' : 'سجل سابق'}</p>
                  <Details items={[
                    ['يعمل', w.is_employed ? 'نعم' : 'لا'], ['الوظيفة', w.job_title], ['جهة العمل', w.employer],
                    ['الدخل الشهري', w.monthly_income == null ? null : money(Number(w.monthly_income), w.currency)],
                    ['دخل آخر', w.other_income == null ? null : money(Number(w.other_income), w.currency)], ['ملاحظات', w.notes],
                  ]} />
                  {!readOnly && <RowActions><LinkButton onClick={() => setDialog({ kind: 'work', record: w })}>تعديل</LinkButton><DeleteButton table="employment_records" id={w.id} what="سجل العمل" /></RowActions>}
                </div>
              ))}
            </section>

            <MeasurementsHistory member={m} />

            {dialog?.kind === 'member' && <MemberForm familyId={m.family_id} member={m} onClose={close} />}
            {dialog?.kind === 'edu' && <EducationForm memberId={m.id} record={dialog.record} onClose={close} />}
            {dialog?.kind === 'work' && <EmploymentForm memberId={m.id} record={dialog.record} onClose={close} />}
          </div>
        )
      }}
    </Ready>
  )
}
