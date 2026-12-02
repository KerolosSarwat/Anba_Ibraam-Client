import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { DeleteButton } from '../../components/ui/DeleteButton'
import { Modal } from '../../components/ui/Modal'
import { Details, FilterBar, FilterInput, FilterSelect, LINK, LinkButton, Ready, RowActions } from '../../components/ui/page'
import { useTable } from '../../lib/data'
import { byId, familyName, servantName } from '../../lib/domain'
import { formatDate, inRange, matches } from '../../lib/format'
import type { Visit } from '../../types/db'
import { VISIT_TYPE, label, toOptions } from '../../types/labels'
import { useCurrentUser } from '../auth/context'
import { useIsManager } from '../families/access'
import { VisitForm } from './VisitForm'

export function VisitsPanel({ familyId }: { familyId?: string }) {
  const user = useCurrentUser()
  const manager = useIsManager()
  const visits = useTable('visits', familyId ? { family_id: familyId } : {})
  const families = useTable('families')
  const profiles = useTable('profiles')
  const [f, setF] = useState({ q: '', type: '', family: '', servant: '', from: '', to: '' })
  const set = (key: keyof typeof f) => (value: string) => setF({ ...f, [key]: value })
  const [form, setForm] = useState<{ visit?: Visit }>()
  const [shown, setShown] = useState<Visit>()

  return (
    <div className="grid gap-3">
      <Button className="no-print justify-self-start" onClick={() => setForm({})}>تسجيل افتقاد</Button>
      <Ready queries={[visits, families, profiles]}>
        {() => {
          const fam = byId(families.data)
          const people = byId(profiles.data)
          const rows = visits.data!.filter((v) =>
            matches(f.q, fam.get(v.family_id)?.display_name, fam.get(v.family_id)?.family_code, v.summary, v.needs, v.persons_met)
            && (!f.type || v.visit_type === f.type) && (!f.family || v.family_id === f.family)
            && (!f.servant || v.visited_by === f.servant) && inRange(v.visit_date, f.from, f.to),
          ).sort((a, b) => `${b.visit_date}${b.created_at}`.localeCompare(`${a.visit_date}${a.created_at}`))
          const columns: Column<Visit>[] = [
            { header: 'التاريخ', cell: (v) => formatDate(v.visit_date) },
            ...(familyId ? [] : [{ header: 'الأسرة', cell: (v: Visit) => <Link className={LINK} to={`/families/${v.family_id}`}>{fam.get(v.family_id)?.display_name ?? '—'}</Link> }]),
            { header: 'الخادم', cell: (v) => servantName(people, v.visited_by) },
            { header: 'نوع الزيارة', cell: (v) => label(VISIT_TYPE, v.visit_type) },
            { header: 'الملخص', cell: (v) => <span className="line-clamp-2">{v.summary ?? '—'}</span> },
            { header: 'الاحتياجات', cell: (v) => <span className="line-clamp-2">{v.needs ?? '—'}</span> },
            { header: 'ملاحظات', cell: (v) => <span className="line-clamp-2">{v.notes ?? '—'}</span> },
            {
              header: 'الإجراءات', cell: (v) => (
                <RowActions>
                  <LinkButton onClick={() => setShown(v)}>التفاصيل</LinkButton>
                  {(manager || v.visited_by === user.id) && <LinkButton onClick={() => setForm({ visit: v })}>تعديل</LinkButton>}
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
                {manager && <FilterSelect label="الخادم" value={f.servant} onChange={set('servant')} options={profiles.data!.map((p) => ({ value: p.id, label: p.full_name }))} />}
                <FilterInput label="من تاريخ" type="date" value={f.from} onChange={set('from')} />
                <FilterInput label="إلى تاريخ" type="date" value={f.to} onChange={set('to')} />
              </FilterBar>
              <DataTable key={JSON.stringify(f)} rows={rows} columns={columns} rowKey={(v) => v.id} empty="لا توجد زيارات" />
              {shown && (
                <Modal title="تفاصيل الزيارة" onClose={() => setShown(undefined)}>
                  <Details items={[
                    ['الأسرة', familyName(fam.get(shown.family_id))], ['التاريخ', formatDate(shown.visit_date)],
                    ['الخادم', servantName(people, shown.visited_by)], ['نوع الزيارة', label(VISIT_TYPE, shown.visit_type)],
                    ['من تمت مقابلتهم', shown.persons_met], ['الملخص', shown.summary], ['الاحتياجات', shown.needs], ['ملاحظات', shown.notes],
                  ]} />
                </Modal>
              )}
            </>
          )
        }}
      </Ready>
      {form && <VisitForm familyId={familyId} visit={form.visit} onClose={() => setForm(undefined)} />}
    </div>
  )
}
