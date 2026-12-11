import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { DeleteButton } from '../../components/ui/DeleteButton'
import { Modal } from '../../components/ui/Modal'
import { Badge, Details, FilterBar, FilterInput, FilterSelect, LINK, LinkButton, Ready, RowActions } from '../../components/ui/page'
import { useTable } from '../../lib/data'
import { byId, familyName, servantName } from '../../lib/domain'
import { formatDate, inRange, matches } from '../../lib/format'
import type { Visit, VisitReviewStatus } from '../../types/db'
import { VISIT_TYPE, label, toOptions } from '../../types/labels'
import { useCurrentUser } from '../auth/context'
import { useIsManager, useCanReviewVisits } from '../families/access'
import { VisitForm } from './VisitForm'
import { VisitReviewForm } from './VisitReviewForm'

const REVIEW_STATUS: Record<VisitReviewStatus, string> = {
  pending: 'في انتظار المراجعة',
  reviewed: 'تمت المراجعة',
  needs_followup: 'مطلوب استكمال',
}

function ReviewBadge({ status }: { status: VisitReviewStatus }) {
  return <Badge tone={status === 'reviewed' ? 'green' : 'amber'}>{REVIEW_STATUS[status]}</Badge>
}

export function VisitsPanel({ familyId, reviewOnly = false }: { familyId?: string; reviewOnly?: boolean }) {
  const user = useCurrentUser()
  const manager = useIsManager()
  const reviewer = useCanReviewVisits()
  const visits = useTable('visits', familyId ? { family_id: familyId } : {})
  const families = useTable('families')
  const profiles = useTable('profiles')
  const [f, setF] = useState({ q: '', type: '', family: '', servant: '', status: '', from: '', to: '' })
  const set = (key: keyof typeof f) => (value: string) => setF({ ...f, [key]: value })
  const [form, setForm] = useState<{ visit?: Visit }>()
  const [shown, setShown] = useState<Visit>()
  const [reviewing, setReviewing] = useState<Visit>()

  return (
    <div className="grid gap-3">
      {!reviewOnly && user.role !== 'service_secretary' && (
        <Button className="no-print justify-self-start" onClick={() => setForm({})}>تسجيل افتقاد</Button>
      )}
      <Ready queries={[visits, families, profiles]}>
        {() => {
          const fam = byId(families.data)
          const people = byId(profiles.data)
          const rows = visits.data!.filter((v) =>
            matches(f.q, fam.get(v.family_id)?.display_name, fam.get(v.family_id)?.family_code, v.summary, v.needs, v.persons_met, v.review_notes)
            && (!f.type || v.visit_type === f.type) && (!f.family || v.family_id === f.family)
            && (!f.servant || v.visited_by === f.servant) && (!f.status || v.review_status === f.status)
            && inRange(v.visit_date, f.from, f.to),
          ).sort((a, b) => reviewOnly
            ? Number(a.review_status === 'reviewed') - Number(b.review_status === 'reviewed') || `${b.visit_date}${b.created_at}`.localeCompare(`${a.visit_date}${a.created_at}`)
            : `${b.visit_date}${b.created_at}`.localeCompare(`${a.visit_date}${a.created_at}`))
          const columns: Column<Visit>[] = [
            { header: 'التاريخ', cell: (v) => formatDate(v.visit_date) },
            ...(familyId ? [] : [{ header: 'الأسرة', cell: (v: Visit) => <Link className={LINK} to={`/families/${v.family_id}`}>{fam.get(v.family_id)?.display_name ?? '—'}</Link> }]),
            { header: 'الخادم', cell: (v) => servantName(people, v.visited_by) },
            { header: 'نوع الزيارة', cell: (v) => label(VISIT_TYPE, v.visit_type) },
            { header: 'الملخص', cell: (v) => <span className="line-clamp-2">{v.summary ?? '—'}</span> },
            { header: 'حالة المراجعة', cell: (v) => <ReviewBadge status={v.review_status} /> },
            {
              header: 'الإجراءات', cell: (v) => (
                <RowActions>
                  <LinkButton onClick={() => setShown(v)}>التفاصيل</LinkButton>
                  {reviewer && <LinkButton onClick={() => setReviewing(v)}>مراجعة</LinkButton>}
                  {user.role !== 'service_secretary' && (manager || v.visited_by === user.id) && <LinkButton onClick={() => setForm({ visit: v })}>تعديل</LinkButton>}
                  {manager && <DeleteButton table="visits" id={v.id} what="الزيارة" />}
                </RowActions>
              ),
            },
          ]
          return (
            <>
              <FilterBar>
                <FilterInput label="بحث" value={f.q} onChange={set('q')} />
                {!familyId && <FilterSelect label="الأسرة" value={f.family} onChange={set('family')} options={families.data!.map((x) => ({ value: x.id, label: familyName(x) }))} />}
                <FilterSelect label="نوع الزيارة" value={f.type} onChange={set('type')} options={toOptions(VISIT_TYPE)} />
                {(manager || reviewer) && <FilterSelect label="الخادم" value={f.servant} onChange={set('servant')} options={profiles.data!.map((p) => ({ value: p.id, label: p.full_name }))} />}
                <FilterSelect label="حالة المراجعة" value={f.status} onChange={set('status')} options={[
                  { value: 'pending', label: REVIEW_STATUS.pending },
                  { value: 'reviewed', label: REVIEW_STATUS.reviewed },
                  { value: 'needs_followup', label: REVIEW_STATUS.needs_followup },
                ]} />
                <FilterInput label="من تاريخ" type="date" value={f.from} onChange={set('from')} />
                <FilterInput label="إلى تاريخ" type="date" value={f.to} onChange={set('to')} />
              </FilterBar>
              <DataTable key={JSON.stringify(f)} rows={rows} columns={columns} rowKey={(v) => v.id} empty="لا توجد افتقادات" />
              {shown && (
                <Modal title="تفاصيل الافتقاد" onClose={() => setShown(undefined)}>
                  <Details items={[
                    ['الأسرة', familyName(fam.get(shown.family_id))], ['التاريخ', formatDate(shown.visit_date)],
                    ['الخادم', servantName(people, shown.visited_by)], ['نوع الزيارة', label(VISIT_TYPE, shown.visit_type)],
                    ['من تمت مقابلتهم', shown.persons_met], ['الملخص', shown.summary], ['الاحتياجات', shown.needs], ['ملاحظات الخادم', shown.notes],
                    ['حالة المراجعة', REVIEW_STATUS[shown.review_status]],
                    ['ملاحظات أمين الخدمة', shown.review_notes],
                    ['راجع الافتقاد', shown.reviewed_by ? servantName(people, shown.reviewed_by) : null],
                    ['تاريخ المراجعة', shown.reviewed_at ? formatDate(shown.reviewed_at) : null],
                  ]} />
                </Modal>
              )}
            </>
          )
        }}
      </Ready>
      {form && <VisitForm familyId={familyId} visit={form.visit} onClose={() => setForm(undefined)} />}
      {reviewing && <VisitReviewForm visit={reviewing} onClose={() => setReviewing(undefined)} />}
    </div>
  )
}
