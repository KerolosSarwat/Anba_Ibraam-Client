import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { LINK, Ready } from '../../components/ui/page'
import { useTable } from '../../lib/data'
import { byId, isStudent, latestByMember } from '../../lib/domain'
import { formatDate, money, monthStart, num, today, totalsText } from '../../lib/format'
import { VISIT_TYPE, label } from '../../types/labels'
import { summarize } from '../assistance/summary'
import { useCurrentUser } from '../auth/context'
import { useIsManager } from '../families/access'

function Panel({ title, empty, children }: { title: string; empty: boolean; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <h2 className="mb-2 font-bold">{title}</h2>
      {empty ? <p className="py-4 text-center text-sm text-slate-500">لا توجد بيانات بعد</p> : <ul className="divide-y divide-slate-100 text-sm">{children}</ul>}
    </section>
  )
}

const Row = ({ to, title, meta }: { to: string; title: string; meta: string }) => (
  <li className="flex items-center justify-between gap-2 py-1"><Link className={LINK} to={to}>{title}</Link><span className="text-end text-xs text-slate-500">{meta}</span></li>
)

export function DashboardPage() {
  const user = useCurrentUser()
  const manager = useIsManager()
  const q = {
    families: useTable('families'), members: useTable('family_members'), education: useTable('education_records'),
    mine: useTable('family_assignments', { servant_id: user.id, unassigned_at: null }), visits: useTable('visits'),
    assistance: useTable('assistance_records'), types: useTable('assistance_types'),
  }

  return (
    <div className="grid gap-5">
      <div>
        <h1 className="text-2xl font-bold">لوحة المتابعة</h1>
        <p className="text-sm text-slate-500">{manager ? 'ملخص بيانات الخدمة' : 'ملخص البيانات المتاحة لك'}</p>
      </div>
      <Ready queries={Object.values(q)}>
        {() => {
          const families = q.families.data!
          const fam = byId(families)
          const types = byId(q.types.data)
          const edu = latestByMember(q.education.data!)
          const students = q.members.data!.filter((m) => m.life_status === 'living' && isStudent(edu.get(m.id)))
          const needs = q.members.data!.filter((m) => m.life_status === 'living' && edu.get(m.id)?.needs_study_assistance)
          const month = q.assistance.data!.filter((a) => a.assistance_date >= monthStart() && a.assistance_date <= today())
          const summary = summarize(month, q.types.data!)
          const newest = <T,>(rows: T[], key: (r: T) => string) => [...rows].sort((a, b) => key(b).localeCompare(key(a))).slice(0, 5)
          const stats: [string, string, string?][] = [
            ['إجمالي الأسر', num(families.length)],
            ['إجمالي الأفراد', num(q.members.data!.length)],
            ['الأسر النشطة', num(families.filter((f) => f.is_active).length)],
            ['الأسر المسندة إليّ', num(q.mine.data!.length)],
            ['عدد الزيارات', num(q.visits.data!.length)],
            ['مساعدات الشهر', num(month.length), totalsText(summary.total)],
            ['عدد الطلاب', num(students.length)],
            ['حالات لديها احتياج تعليمي', num(needs.length)],
          ]
          return (
            <>
              <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {stats.map(([title, value, extra]) => (
                  <div key={title} className="rounded-xl border border-slate-200 bg-white p-4">
                    <dt className="text-sm text-slate-500">{title}</dt>
                    <dd className="mt-1 text-3xl font-bold text-brand-700">{value}</dd>
                    {extra && <dd className="text-xs font-semibold text-slate-600">{extra}</dd>}
                  </div>
                ))}
              </dl>
              <div className="grid items-start gap-3 lg:grid-cols-2">
                <Panel title="ملخص مساعدات الشهر" empty={!summary.byType.length}>
                  {summary.byType.map((t) => <li key={t.id} className="flex justify-between gap-2 py-2"><span>{t.name} ({num(t.count)})</span><b>{totalsText(t.totals)}</b></li>)}
                </Panel>
                <Panel title="آخر الأسر المضافة" empty={!families.length}>
                  {newest(families, (f) => f.created_at).map((f) => <Row key={f.id} to={`/families/${f.id}`} title={f.display_name} meta={formatDate(f.created_at)} />)}
                </Panel>
                <Panel title="آخر الافتقادات" empty={!q.visits.data!.length}>
                  {newest(q.visits.data!, (v) => v.visit_date + v.created_at).map((v) => <Row key={v.id} to={`/families/${v.family_id}?tab=visits`} title={fam.get(v.family_id)?.display_name ?? '—'} meta={`${label(VISIT_TYPE, v.visit_type)} — ${formatDate(v.visit_date)}`} />)}
                </Panel>
                <Panel title="آخر المساعدات" empty={!q.assistance.data!.length}>
                  {newest(q.assistance.data!, (a) => a.assistance_date + a.created_at).map((a) => <Row key={a.id} to={`/families/${a.family_id}?tab=assistance`} title={fam.get(a.family_id)?.display_name ?? '—'}
                    meta={`${types.get(a.assistance_type_id)?.name ?? ''}${a.monetary_value != null ? ` — ${money(Number(a.monetary_value), a.currency)}` : ''} — ${formatDate(a.assistance_date)}`} />)}
                </Panel>
              </div>
            </>
          )
        }}
      </Ready>
    </div>
  )
}
