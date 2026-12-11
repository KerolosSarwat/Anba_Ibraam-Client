import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { DeleteButton } from '../../components/ui/DeleteButton'
import { Modal } from '../../components/ui/Modal'
import { Details, FilterBar, FilterInput, FilterSelect, LINK, LinkButton, Ready, RowActions } from '../../components/ui/page'
import { useTable } from '../../lib/data'
import { byId, familyName, servantName } from '../../lib/domain'
import { formatDate, inRange, matches, money, num, totalsText } from '../../lib/format'
import type { Assistance } from '../../types/db'
import { useCurrentUser } from '../auth/context'
import { useIsManager } from '../families/access'
import { AssistanceForm } from './AssistanceForm'
import { summarize } from './summary'

function Items({ recordId }: { recordId: string }) {
  const items = useTable('assistance_items', { assistance_record_id: recordId })
  return (
    <Ready queries={[items]}>
      {() => items.data!.length === 0 ? <p className="text-sm text-slate-500">لا توجد تفاصيل مواد.</p> : (
        <ul className="grid gap-1 text-sm">
          {items.data!.map((i) => (
            <li key={i.id} className="rounded-lg bg-slate-50 p-2">
              <b>{i.item_name}</b>{i.quantity != null && ` — ${num(Number(i.quantity))}`} {i.unit} {i.description && <span className="text-slate-500">({i.description})</span>}
            </li>
          ))}
        </ul>
      )}
    </Ready>
  )
}

export function AssistancePanel({ familyId }: { familyId?: string }) {
  const user = useCurrentUser()
  const manager = useIsManager()
  const records = useTable('assistance_records', familyId ? { family_id: familyId } : {})
  const families = useTable('families')
  const members = useTable('family_members', familyId ? { family_id: familyId } : {})
  const types = useTable('assistance_types')
  const profiles = useTable('profiles')
  const [f, setF] = useState({ q: '', type: '', family: '', from: '', to: '' })
  const set = (key: keyof typeof f) => (value: string) => setF({ ...f, [key]: value })
  const [form, setForm] = useState<{ record?: Assistance }>()
  const [shown, setShown] = useState<Assistance>()

  return (
    <div className="grid gap-3">
      {user.role !== 'service_secretary' && <Button className="no-print justify-self-start" onClick={() => setForm({})}>إضافة مساعدة</Button>}
      <Ready queries={[records, families, members, types, profiles]}>
        {() => {
          const fam = byId(families.data)
          const mem = byId(members.data)
          const typ = byId(types.data)
          const people = byId(profiles.data)
          const rows = records.data!.filter((r) =>
            matches(f.q, fam.get(r.family_id)?.display_name, fam.get(r.family_id)?.family_code, mem.get(r.member_id ?? '')?.full_name, r.description, r.source, r.notes, typ.get(r.assistance_type_id)?.name)
            && (!f.type || r.assistance_type_id === f.type) && (!f.family || r.family_id === f.family) && inRange(r.assistance_date, f.from, f.to),
          ).sort((a, b) => `${b.assistance_date}${b.created_at}`.localeCompare(`${a.assistance_date}${a.created_at}`))
          const { total, byType } = summarize(rows, types.data!)
          const value = (r: Assistance) => (r.monetary_value == null ? '—' : money(Number(r.monetary_value), r.currency))
          const columns: Column<Assistance>[] = [
            { header: 'التاريخ', cell: (r) => formatDate(r.assistance_date) },
            ...(familyId ? [] : [{ header: 'الأسرة', cell: (r: Assistance) => <Link className={LINK} to={`/families/${r.family_id}`}>{fam.get(r.family_id)?.display_name ?? '—'}</Link> }]),
            { header: 'المستفيد', cell: (r) => mem.get(r.member_id ?? '')?.full_name ?? 'الأسرة' },
            { header: 'النوع', cell: (r) => typ.get(r.assistance_type_id)?.name ?? '—' },
            { header: 'القيمة', cell: value },
            { header: 'الوصف', cell: (r) => <span className="line-clamp-2">{r.description ?? '—'}</span> },
            {
              header: 'الإجراءات', cell: (r) => (
                <RowActions>
                  <LinkButton onClick={() => setShown(r)}>التفاصيل</LinkButton>
                  {user.role !== 'service_secretary' && (manager || r.created_by === user.id) && <LinkButton onClick={() => setForm({ record: r })}>تعديل</LinkButton>}
                  {manager && <DeleteButton table="assistance_records" id={r.id} what="المساعدة" />}
                </RowActions>
              ),
            },
          ]
          return (
            <>
              <FilterBar>
                <FilterInput label="بحث" value={f.q} onChange={set('q')} />
                <FilterSelect label="النوع" value={f.type} onChange={set('type')} options={types.data!.map((t) => ({ value: t.id, label: t.name }))} />
                {!familyId && <FilterSelect label="الأسرة" value={f.family} onChange={set('family')} options={families.data!.map((x) => ({ value: x.id, label: familyName(x) }))} />}
                <FilterInput label="من تاريخ" type="date" value={f.from} onChange={set('from')} />
                <FilterInput label="إلى تاريخ" type="date" value={f.to} onChange={set('to')} />
              </FilterBar>
              <section className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-sm text-slate-500">إجمالي المساعدات المالية حسب الفلاتر</p>
                <p className="text-2xl font-bold text-brand-700">{totalsText(total)}</p>
                {byType.length > 0 && (
                  <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
                    {byType.map((t) => <li key={t.id} className="rounded-lg bg-brand-50 p-2"><b>{t.name}</b><br />{num(t.count)} مساعدة — {totalsText(t.totals)}</li>)}
                  </ul>
                )}
              </section>
              <DataTable key={JSON.stringify(f)} rows={rows} columns={columns} rowKey={(r) => r.id} empty="لا توجد مساعدات" />
              {shown && (
                <Modal title="تفاصيل المساعدة" onClose={() => setShown(undefined)}>
                  <div className="grid gap-3">
                    <Details items={[
                      ['الأسرة', familyName(fam.get(shown.family_id))], ['المستفيد', mem.get(shown.member_id ?? '')?.full_name ?? 'الأسرة'],
                      ['النوع', typ.get(shown.assistance_type_id)?.name], ['التاريخ', formatDate(shown.assistance_date)],
                      ['القيمة', value(shown)], ['الكمية', shown.quantity == null ? null : num(Number(shown.quantity))],
                      ['قام بالتسليم', servantName(people, shown.delivered_by)], ['المصدر', shown.source],
                      ['الوصف', shown.description], ['ملاحظات', shown.notes],
                    ]} />
                    <h3 className="font-bold">المواد</h3>
                    <Items recordId={shown.id} />
                  </div>
                </Modal>
              )}
            </>
          )
        }}
      </Ready>
      {form && <AssistanceForm familyId={familyId} record={form.record} onClose={() => setForm(undefined)} />}
    </div>
  )
}
