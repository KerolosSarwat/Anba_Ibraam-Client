import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { DataTable } from '../../components/ui/DataTable'
import { DeleteButton } from '../../components/ui/DeleteButton'
import type { Field, OutputValues } from '../../components/ui/fields'
import { FormDialog } from '../../components/ui/FormDialog'
import { PageHeader, Ready } from '../../components/ui/page'
import { insertRow, useSave, useTable } from '../../lib/data'
import { byId, measurementValue, servantName } from '../../lib/domain'
import { formatDate, latinDigits, today } from '../../lib/format'
import { UserError } from '../../lib/errors'
import type { Member } from '../../types/db'
import { useCurrentUser } from '../auth/context'
import { useIsManager } from '../families/access'
import { applicable, optionList } from './definitions'

export function MeasurementForm({ member, onClose }: { member: Member; onClose: () => void }) {
  const user = useCurrentUser()
  const definitions = useTable('measurement_definitions')
  const list = (definitions.data ?? []).filter((d) => d.is_active && applicable(d, member))

  const save = useSave(async (v: OutputValues) => {
    const rows = list.flatMap((d) => {
      const value = v[d.id]
      if (value === null || value === undefined) return []
      const n = Number(latinDigits(String(value)))
      const numeric = d.measurement_type === 'numeric' && Number.isFinite(n)
      return [{
        member_id: member.id, measurement_definition_id: d.id, recorded_at: v.recorded_at, notes: v.notes,
        created_by: user.id, value_numeric: numeric ? n : null, value_text: numeric ? null : String(value),
      }]
    })
    if (!rows.length) throw new UserError('أدخل مقاسًا واحدًا على الأقل.')
    await insertRow('clothing_measurements', rows) // إضافة فقط: القياسات القديمة تبقى
    onClose()
  })

  if (!definitions.data) return null
  const fields: Field[] = [
    ...list.map((d): Field => {
      const options = optionList(d.predefined_options)
      return {
        name: d.id, label: d.unit ? `${d.name} (${d.unit})` : d.name,
        type: options.length ? 'select' : d.measurement_type === 'numeric' ? 'number' : 'text',
        options: options.map((o) => ({ value: o, label: o })),
      }
    }),
    { name: 'recorded_at', label: 'تاريخ القياس', type: 'date', required: true },
    { name: 'notes', label: 'ملاحظات', type: 'textarea' },
  ]
  return <FormDialog title={`مقاسات: ${member.full_name}`} fields={fields} initial={{ recorded_at: today() }}
    pending={save.isPending} onClose={onClose} onSubmit={(v) => save.mutate(v)} />
}

export function MeasurementsHistory({ member }: { member: Member }) {
  const user = useCurrentUser()
  const manager = useIsManager()
  const rows = useTable('clothing_measurements', { member_id: member.id })
  const definitions = useTable('measurement_definitions')
  const profiles = useTable('profiles')
  const [open, setOpen] = useState(false)
  return (
    <section className="grid gap-3">
      <PageHeader title="مقاسات الملابس">{user.role !== 'service_secretary' && <Button variant="secondary" onClick={() => setOpen(true)}>تسجيل مقاسات</Button>}</PageHeader>
      <Ready queries={[rows, definitions, profiles]}>
        {() => {
          const defs = byId(definitions.data)
          const people = byId(profiles.data)
          return (
            <DataTable empty="لا توجد مقاسات مسجلة" rowKey={(r) => r.id}
              rows={[...rows.data!].sort((a, b) => `${b.recorded_at}${b.created_at}`.localeCompare(`${a.recorded_at}${a.created_at}`))}
              columns={[
                { header: 'التاريخ', cell: (r) => formatDate(r.recorded_at) },
                { header: 'نوع المقاس', cell: (r) => defs.get(r.measurement_definition_id)?.name ?? '—' },
                { header: 'القيمة', cell: (r) => <b>{measurementValue(r)}</b> },
                { header: 'سجله', cell: (r) => servantName(people, r.created_by) },
                { header: 'ملاحظات', cell: (r) => r.notes ?? '—' },
                { header: 'الإجراءات', cell: (r) => (user.role !== 'service_secretary' && (manager || r.created_by === user.id) ? <DeleteButton table="clothing_measurements" id={r.id} what="القياس" /> : '—') },
              ]} />
          )
        }}
      </Ready>
      {open && user.role !== 'service_secretary' && <MeasurementForm member={member} onClose={() => setOpen(false)} />}
    </section>
  )
}
