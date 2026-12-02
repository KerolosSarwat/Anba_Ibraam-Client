import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { DataTable } from '../../components/ui/DataTable'
import type { OutputValues } from '../../components/ui/fields'
import { FormDialog } from '../../components/ui/FormDialog'
import { Modal } from '../../components/ui/Modal'
import { Badge, FilterBar, FilterInput, FilterSelect, LINK, LinkButton, PageHeader, Ready, RowActions } from '../../components/ui/page'
import { insertRow, updateRow, useSave, useTable } from '../../lib/data'
import { byId, familyName, servantName } from '../../lib/domain'
import { UserError } from '../../lib/errors'
import { formatDate, matches } from '../../lib/format'
import type { Assignment, Family } from '../../types/db'
import { useCurrentUser } from '../auth/context'

function AssignForm({ family, current, onClose }: { family: Family; current?: Assignment; onClose: () => void }) {
  const user = useCurrentUser()
  const profiles = useTable('profiles', { is_active: true })
  const save = useSave(async (v: OutputValues) => {
    if (current?.servant_id === v.servant_id) throw new UserError('الأسرة مسندة لهذا الخادم بالفعل.')
    // قيد قاعدة البيانات: إسناد نشط واحد لكل أسرة، فننهي الحالي أولًا
    if (current) await updateRow('family_assignments', current.id, { unassigned_at: new Date().toISOString() })
    try {
      await insertRow('family_assignments', { family_id: family.id, servant_id: v.servant_id, notes: v.notes, assigned_by: user.id })
    } catch (error) {
      if (current) await updateRow('family_assignments', current.id, { unassigned_at: null }).catch(() => {})
      throw error
    }
    onClose()
  }, 'تم الإسناد')
  if (!profiles.data) return null
  return <FormDialog title={`${current ? 'تغيير خادم' : 'إسناد'}: ${family.display_name}`} onClose={onClose}
    pending={save.isPending} onSubmit={(v) => save.mutate(v)} fields={[
      { name: 'servant_id', label: 'الخادم', type: 'select', required: true, searchable: true, wide: true, options: profiles.data.map((p) => ({ value: p.id, label: p.full_name })) },
      { name: 'notes', label: 'ملاحظات', type: 'textarea' },
    ]} />
}

export function AssignmentsPage() {
  const families = useTable('families')
  const assignments = useTable('family_assignments')
  const profiles = useTable('profiles')
  const [f, setF] = useState({ q: '', servant: '' })
  const [assigning, setAssigning] = useState<Family>()
  const [history, setHistory] = useState<Family>()
  const [ending, setEnding] = useState<Assignment>()
  const end = useSave((a: Assignment) => updateRow('family_assignments', a.id, { unassigned_at: new Date().toISOString() }), 'تم إنهاء الإسناد')

  return (
    <div className="grid gap-4">
      <PageHeader title="إسناد الأسر للخدام"><Link to="/servants" className={LINK}>قائمة الخدام</Link></PageHeader>
      <Ready queries={[families, assignments, profiles]}>
        {() => {
          const people = byId(profiles.data)
          const active = new Map(assignments.data!.filter((a) => !a.unassigned_at).map((a) => [a.family_id, a]))
          const rows = families.data!.filter((x) => matches(f.q, x.display_name, x.family_code, x.area)
            && (!f.servant || (f.servant === 'none' ? !active.has(x.id) : active.get(x.id)?.servant_id === f.servant)))
            .sort((a, b) => a.display_name.localeCompare(b.display_name, 'ar'))
          return (
            <>
              <FilterBar>
                <FilterInput label="بحث بالأسرة أو الكود أو المنطقة" value={f.q} onChange={(q) => setF({ ...f, q })} />
                <FilterSelect label="عرض أسر خادم" value={f.servant} onChange={(servant) => setF({ ...f, servant })}
                  options={[{ value: 'none', label: 'غير مسندة' }, ...profiles.data!.map((p) => ({ value: p.id, label: p.full_name }))]} />
              </FilterBar>
              <DataTable key={JSON.stringify(f)} rows={rows} rowKey={(x) => x.id} empty="لا توجد أسر مطابقة" columns={[
                { header: 'الأسرة', cell: (x) => <Link className={LINK} to={`/families/${x.id}`}>{familyName(x)}</Link> },
                { header: 'المنطقة', cell: (x) => x.area ?? '—' },
                { header: 'الخادم الحالي', cell: (x) => (active.has(x.id) ? servantName(people, active.get(x.id)!.servant_id) : <Badge tone="amber">غير مسندة</Badge>) },
                { header: 'تاريخ الإسناد', cell: (x) => formatDate(active.get(x.id)?.assigned_at) },
                {
                  header: 'الإجراءات', cell: (x) => (
                    <RowActions>
                      <LinkButton onClick={() => setAssigning(x)}>{active.has(x.id) ? 'تغيير' : 'إسناد'}</LinkButton>
                      {active.has(x.id) && <LinkButton danger onClick={() => setEnding(active.get(x.id))}>إنهاء</LinkButton>}
                      <LinkButton onClick={() => setHistory(x)}>السجل</LinkButton>
                    </RowActions>
                  ),
                },
              ]} />
              {assigning && <AssignForm family={assigning} current={active.get(assigning.id)} onClose={() => setAssigning(undefined)} />}
              {history && (
                <Modal title={`سجل الإسناد: ${history.display_name}`} onClose={() => setHistory(undefined)}>
                  <DataTable empty="لا يوجد إسناد سابق" rowKey={(a) => a.id}
                    rows={assignments.data!.filter((a) => a.family_id === history.id).sort((a, b) => b.assigned_at.localeCompare(a.assigned_at))}
                    columns={[
                      { header: 'الخادم', cell: (a) => servantName(people, a.servant_id) },
                      { header: 'من', cell: (a) => formatDate(a.assigned_at) },
                      { header: 'إلى', cell: (a) => (a.unassigned_at ? formatDate(a.unassigned_at) : <Badge tone="green">حالي</Badge>) },
                      { header: 'أسنده', cell: (a) => servantName(people, a.assigned_by) },
                      { header: 'ملاحظات', cell: (a) => a.notes ?? '—' },
                    ]} />
                </Modal>
              )}
            </>
          )
        }}
      </Ready>
      {ending && <ConfirmDialog open title="إنهاء الإسناد" message="ستصبح الأسرة غير مسندة لأي خادم. هل تريد المتابعة؟" confirmLabel="إنهاء الإسناد"
        onCancel={() => setEnding(undefined)} onConfirm={() => { end.mutate(ending); setEnding(undefined) }} />}
    </div>
  )
}
