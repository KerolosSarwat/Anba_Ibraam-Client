import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { DataTable } from '../../components/ui/DataTable'
import { Badge, Details, LINK, LinkButton, Ready, Tabs } from '../../components/ui/page'
import { EmptyState } from '../../components/ui/states'
import { useTable } from '../../lib/data'
import { byId, familyIncome, isStudent, latestByMember, latestMeasurements, measurementValue, servantName } from '../../lib/domain'
import { formatDate, num, totalsText } from '../../lib/format'
import type { Member } from '../../types/db'
import { INSTITUTION, label } from '../../types/labels'
import { AssistanceForm } from '../assistance/AssistanceForm'
import { AssistancePanel } from '../assistance/AssistancePanel'
import { useCurrentUser } from '../auth/context'
import { MeasurementForm } from '../clothing/Measurements'
import { MemberForm } from '../members/MemberForm'
import { MembersTable } from '../members/MembersTable'
import { VisitForm } from '../visits/VisitForm'
import { VisitsPanel } from '../visits/VisitsPanel'
import { useCanEditMembers, useIsManager } from './access'
import { FamilyForm } from './FamilyForm'

const TABS = [
  { value: 'info', label: 'بيانات الأسرة' }, { value: 'members', label: 'أفراد الأسرة' },
  { value: 'study', label: 'الدراسة والعمل' }, { value: 'visits', label: 'الافتقاد' },
  { value: 'assistance', label: 'المساعدات' }, { value: 'clothing', label: 'مقاسات الملابس' },
]

export function FamilyPage() {
  const { id = '' } = useParams()
  const user = useCurrentUser()
  const manager = useIsManager()
  const canEdit = useCanEditMembers()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') ?? 'info'
  const families = useTable('families', { id })
  const members = useTable('family_members', { family_id: id })
  const ids = members.data?.map((m) => m.id) ?? []
  const education = useTable('education_records', { member_id: ids }, !!members.data)
  const employment = useTable('employment_records', { member_id: ids }, !!members.data)
  const measurements = useTable('clothing_measurements', { member_id: ids }, !!members.data)
  const definitions = useTable('measurement_definitions')
  const assignments = useTable('family_assignments', { family_id: id, unassigned_at: null })
  const profiles = useTable('profiles')
  const [dialog, setDialog] = useState<'family' | 'member' | 'visit' | 'assistance'>()
  const [measuring, setMeasuring] = useState<Member>()
  const close = () => setDialog(undefined)

  return (
    <Ready queries={[families, members, education, employment, measurements, definitions, assignments, profiles]}>
      {() => {
        const family = families.data![0]
        if (!family) return <EmptyState title="الأسرة غير موجودة أو ليست لديك صلاحية لعرضها" />
        const list = [...members.data!].sort((a, b) => Number(b.is_head_of_family) - Number(a.is_head_of_family) || (a.birth_date ?? '9').localeCompare(b.birth_date ?? '9'))
        const assignment = assignments.data![0]
        const servant = !assignment ? (manager ? 'غير مسندة' : '—')
          : assignment.servant_id === user.id ? user.fullName : servantName(byId(profiles.data), assignment.servant_id)
        const income = familyIncome(list, employment.data!)
        const edu = latestByMember(education.data!)
        const work = latestByMember(employment.data!)
        const latest = latestMeasurements(measurements.data!)
        const defs = definitions.data!.filter((d) => d.is_active)

        return (
          <div className="grid gap-4">
            <header className="grid gap-3 rounded-2xl bg-brand-900 p-5 text-white print:bg-white print:text-black">
              <div className="flex flex-wrap items-center gap-2">
                <bdi className="rounded bg-white/15 px-2 py-0.5 text-sm font-bold">{family.family_code ?? '—'}</bdi>
                <Badge tone={family.is_active ? 'green' : 'gray'}>{family.is_active ? 'نشطة' : 'غير نشطة'}</Badge>
              </div>
              <h1 className="text-2xl font-bold">{family.display_name}</h1>
              <dl className="grid gap-2 text-sm sm:grid-cols-4">
                {[['العنوان', family.address], ['المنطقة', family.area], ['الخادم الحالي', servant], ['عدد الأفراد', num(list.length)]].map(([k, v]) => (
                  <div key={k}><dt className="text-xs opacity-70">{k}</dt><dd className="font-semibold">{v || '—'}</dd></div>
                ))}
              </dl>
              {user.role !== 'service_secretary' && (
                <div className="no-print flex flex-wrap gap-2">
                  <Button variant="secondary" onClick={() => setDialog('member')}>إضافة فرد</Button>
                  <Button variant="secondary" onClick={() => setDialog('visit')}>تسجيل افتقاد</Button>
                  <Button variant="secondary" onClick={() => setDialog('assistance')}>إضافة مساعدة</Button>
                </div>
              )}
            </header>

            <Tabs tabs={TABS} active={tab} onChange={(value) => setParams({ tab: value }, { replace: true })} />

            {tab === 'info' && (
              <div className="grid gap-3">
                {manager && <Button className="justify-self-start" onClick={() => setDialog('family')}>تعديل بيانات الأسرة</Button>}
                <Details items={[
                  ['كود الأسرة', family.family_code], ['اسم الأسرة', family.display_name], ['العنوان', family.address], ['المنطقة', family.area],
                  ['رب الأسرة', list.find((m) => m.is_head_of_family)?.full_name ?? 'غير محدد'], ['تاريخ الإضافة', formatDate(family.created_at)],
                  ['إجمالي الدخل الشهري المسجل', income.count ? `${totalsText(income.totals)} (من ${num(income.count)} فرد)` : 'لا توجد بيانات دخل'],
                  ['ملاحظات', family.notes],
                ]} />
                <p className="text-xs text-slate-500">الدخل محسوب من أحدث سجل عمل لكل فرد حي يقيم مع الأسرة.</p>
              </div>
            )}
            {tab === 'members' && <MembersTable members={list} education={education.data!} employment={employment.data!} canEdit={() => canEdit(id)} />}
            {tab === 'study' && (
              <DataTable rows={list.filter((m) => m.life_status === 'living')} rowKey={(m) => m.id} empty="لا يوجد أفراد" columns={[
                { header: 'الاسم', cell: (m) => m.full_name },
                { header: 'حالة الدراسة', cell: (m) => (isStudent(edu.get(m.id)) ? <Badge tone="amber">طالب</Badge> : edu.has(m.id) ? 'غير ملتحق' : '—') },
                { header: 'الدراسة', cell: (m) => { const e = edu.get(m.id); return e ? [label(INSTITUTION, e.institution_type), e.school_name ?? e.university_name, e.faculty, e.grade].filter(Boolean).join(' - ') : '—' } },
                { header: 'احتياج دراسي', cell: (m) => (edu.get(m.id)?.needs_study_assistance ? <Badge tone="amber">{edu.get(m.id)?.study_assistance_notes || 'نعم'}</Badge> : '—') },
                { header: 'العمل', cell: (m) => { const w = work.get(m.id); return w ? (w.is_employed ? [w.job_title, w.employer].filter(Boolean).join(' - ') || 'يعمل' : 'لا يعمل') : '—' } },
                { header: 'الدخل', cell: (m) => { const w = work.get(m.id); return w && (w.monthly_income != null || w.other_income != null) ? totalsText(familyIncome([{ ...m, lives_with_family: true }], [w]).totals) : '—' } },
                { header: 'الإجراءات', cell: (m) => <Link className={LINK} to={`/members/${m.id}`}>إدارة</Link> },
              ]} />
            )}
            {tab === 'visits' && <VisitsPanel familyId={id} />}
            {tab === 'assistance' && <AssistancePanel familyId={id} />}
            {tab === 'clothing' && (
              <DataTable rows={list.filter((m) => m.life_status === 'living')} rowKey={(m) => m.id} empty="لا يوجد أفراد" columns={[
                { header: 'الاسم', cell: (m) => <Link className={LINK} to={`/members/${m.id}`}>{m.full_name}</Link> },
                ...defs.map((d) => ({ header: d.name, cell: (m: Member) => measurementValue(latest.get(`${m.id}|${d.id}`)) || '—' })),
                { header: 'الإجراءات', cell: (m) => <LinkButton onClick={() => setMeasuring(m)}>تسجيل مقاسات</LinkButton> },
              ]} />
            )}

            {dialog === 'family' && <FamilyForm family={family} onClose={close} />}
            {dialog === 'member' && <MemberForm familyId={id} onClose={close} />}
            {dialog === 'visit' && <VisitForm familyId={id} onClose={close} />}
            {dialog === 'assistance' && <AssistanceForm familyId={id} onClose={close} />}
            {measuring && <MeasurementForm member={measuring} onClose={() => setMeasuring(undefined)} />}
          </div>
        )
      }}
    </Ready>
  )
}
