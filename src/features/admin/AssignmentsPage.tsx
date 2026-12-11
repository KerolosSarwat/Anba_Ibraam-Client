import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { DataTable } from '../../components/ui/DataTable'
import { FormDialog } from '../../components/ui/FormDialog'
import { Modal } from '../../components/ui/Modal'
import { Badge, LINK, LinkButton, PageHeader, Ready, RowActions } from '../../components/ui/page'
import { insertRow, updateRow, useSave, useTable } from '../../lib/data'
import { familyName } from '../../lib/domain'
import { formatDate, matches } from '../../lib/format'
import type { Family, FamilyGroupAssignment, ServantGroup } from '../../types/db'
import { db } from '../../lib/supabase'
import { useCurrentUser } from '../auth/context'

function GroupDialog({ group, profiles, members, onClose }: {
  group?: ServantGroup; profiles: { id: string; full_name: string; is_active: boolean }[]
  members: { servant_id: string }[]; onClose: () => void
}) {
  const [name, setName] = useState(group?.name ?? '')
  const [notes, setNotes] = useState(group?.notes ?? '')
  const [selected, setSelected] = useState<string[]>(members.map((m) => m.servant_id))
  const save = useSave(async () => {
    if (name.trim().length < 2) throw new Error('اكتب اسمًا صحيحًا للمجموعة')
    if (!selected.length) throw new Error('اختر خادمًا واحدًا على الأقل')
    let id = group?.id
    if (group) await updateRow('servant_groups', group.id, { name: name.trim(), notes: notes.trim() || null, updated_at: new Date().toISOString() })
    else id = (await insertRow('servant_groups', { name: name.trim(), notes: notes.trim() || null }))[0].id
    const { error } = await db().rpc('set_servant_group_members', { _group_id: id, _servant_ids: selected })
    if (error) throw error
    onClose()
  }, group ? 'تم تحديث المجموعة وأعضائها' : 'تم إنشاء المجموعة')
  const toggle = (id: string) => setSelected((old) => old.includes(id) ? old.filter((x) => x !== id) : [...old, id])
  const submit = (e: FormEvent) => { e.preventDefault(); save.mutate() }
  return <Modal title={group ? 'تعديل مجموعة خدام' : 'إنشاء مجموعة خدام'} onClose={onClose}>
    <form onSubmit={submit} className="grid gap-4">
      <label className="grid gap-1 text-sm font-semibold">اسم المجموعة
        <input className="min-h-11 rounded-lg border border-slate-300 px-3" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={100} />
      </label>
      <label className="grid gap-1 text-sm font-semibold">ملاحظات
        <textarea className="rounded-lg border border-slate-300 p-3" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </label>
      <div className="grid gap-2">
        <p className="text-sm font-bold">أعضاء المجموعة</p>
        <div className="max-h-64 overflow-auto rounded-lg border border-slate-200 p-3">
          {profiles.filter((p) => p.is_active).map((p) => <label key={p.id} className="flex min-h-10 items-center gap-2 border-b border-slate-100 last:border-0">
            <input type="checkbox" checked={selected.includes(p.id)} onChange={() => toggle(p.id)} /><span>{p.full_name}</span>
          </label>)}
        </div>
        <p className="text-xs text-slate-500">يمكن للخادم أن يكون عضوًا في أكثر من مجموعة.</p>
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>إلغاء</Button>
        <Button type="submit" loading={save.isPending}>حفظ المجموعة</Button>
      </div>
    </form>
  </Modal>
}

function AssignForm({ family, groups, current, onClose }: {
  family: Family; groups: ServantGroup[]; current?: FamilyGroupAssignment; onClose: () => void
}) {
  const user = useCurrentUser()
  const save = useSave(async (v: Record<string, string | number | boolean | null>) => {
    if (current?.group_id === v.group_id) throw new Error('الأسرة مسندة لهذه المجموعة بالفعل')
    if (current) await updateRow('family_group_assignments', current.id, { unassigned_at: new Date().toISOString() })
    try {
      await insertRow('family_group_assignments', { family_id: family.id, group_id: v.group_id, notes: v.notes, assigned_by: user.id })
      const { error: legacyError } = await db().from('family_assignments').update({ unassigned_at: new Date().toISOString() }).eq('family_id', family.id).is('unassigned_at', null)
      if (legacyError) throw legacyError
    } catch (error) {
      if (current) await updateRow('family_group_assignments', current.id, { unassigned_at: null }).catch(() => {})
      throw error
    }
    onClose()
  }, 'تم إسناد الأسرة للمجموعة')
  return <FormDialog title={`إسناد: ${family.display_name}`} onClose={onClose} pending={save.isPending}
    onSubmit={(v) => save.mutate(v)} fields={[
      { name: 'group_id', label: 'مجموعة الخدام', type: 'select', required: true, searchable: true, wide: true,
        options: groups.map((g) => ({ value: g.id, label: g.name })) },
      { name: 'notes', label: 'ملاحظات', type: 'textarea' },
    ]} initial={current ? { group_id: current.group_id, notes: current.notes } : undefined} />
}

export function AssignmentsPage() {
  const families = useTable('families')
  const groups = useTable('servant_groups')
  const members = useTable('servant_group_members')
  const assignments = useTable('family_group_assignments')
  const profiles = useTable('profiles')
  const [q, setQ] = useState('')
  const [groupFilter, setGroupFilter] = useState('')
  const [assigning, setAssigning] = useState<Family>()
  const [editingGroup, setEditingGroup] = useState<ServantGroup | null | undefined>(undefined)
  const [history, setHistory] = useState<Family>()
  const [ending, setEnding] = useState<FamilyGroupAssignment>()
  const [deletingGroup, setDeletingGroup] = useState<ServantGroup>()
  const deleteGroup = useSave(async (group: ServantGroup) => {
    const { error } = await db().rpc('admin_delete_servant_group', { _group_id: group.id })
    if (error) throw error
    setDeletingGroup(undefined)
  }, 'تم حذف المجموعة وسجل إسناداتها السابق')
  const end = useSave((a: FamilyGroupAssignment) => updateRow('family_group_assignments', a.id, { unassigned_at: new Date().toISOString() }), 'تم إنهاء الإسناد')

  return <div className="grid gap-4">
    <PageHeader title="مجموعات الخدام وإسناد الأسر"><Link to="/servants" className={LINK}>قائمة الخدام</Link></PageHeader>
    <Ready queries={[families, groups, members, assignments, profiles]}>
      {() => {
        const people = new Map(profiles.data!.map((p) => [p.id, p.full_name]))
        const active = new Map(assignments.data!.filter((a) => !a.unassigned_at).map((a) => [a.family_id, a]))
        const groupById = new Map(groups.data!.map((g) => [g.id, g]))
        const rows = families.data!.filter((f) => matches(q, f.display_name, f.family_code, f.area)
          && (!groupFilter || (groupFilter === 'none' ? !active.has(f.id) : active.get(f.id)?.group_id === groupFilter)))
          .sort((a, b) => a.display_name.localeCompare(b.display_name, 'ar'))
        return <>
          <div className="flex flex-wrap items-center gap-2"><Button onClick={() => setEditingGroup(null)}>إنشاء مجموعة جديدة</Button><span className="text-sm text-slate-500">عدد المجموعات: {groups.data!.length}</span></div>
          <div className="grid gap-3 sm:grid-cols-2">
            {groups.data!.map((g) => {
              const names = members.data!.filter((m) => m.group_id === g.id).map((m) => people.get(m.servant_id) ?? 'خادم')
              return <section key={g.id} className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-start justify-between gap-2"><div><h2 className="font-bold">{g.name}</h2><p className="mt-1 text-sm text-slate-500">{names.join('، ') || 'لا يوجد أعضاء'}</p></div><RowActions><LinkButton onClick={() => setEditingGroup(g)}>تعديل</LinkButton><LinkButton danger onClick={() => setDeletingGroup(g)}>حذف</LinkButton></RowActions></div>
              </section>
            })}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-sm">بحث عن أسرة<input className="min-h-11 rounded-lg border border-slate-300 px-3" value={q} onChange={(e) => setQ(e.target.value)} placeholder="اسم الأسرة أو الكود أو المنطقة" /></label>
            <label className="grid gap-1 text-sm">تصفية حسب المجموعة<select className="min-h-11 rounded-lg border border-slate-300 px-3" value={groupFilter} onChange={(e) => setGroupFilter(e.target.value)}>
              <option value="">كل الأسر</option><option value="none">غير مسندة</option>{groups.data!.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select></label>
          </div>
          <DataTable key={q + groupFilter} rows={rows} rowKey={(x) => x.id} empty="لا توجد أسر مطابقة" columns={[
            { header: 'الأسرة', cell: (x) => <Link className={LINK} to={`/families/${x.id}`}>{familyName(x)}</Link> },
            { header: 'المنطقة', cell: (x) => x.area ?? '—' },
            { header: 'المجموعة المسؤولة', cell: (x) => active.has(x.id) ? groupById.get(active.get(x.id)!.group_id)?.name ?? '—' : <Badge tone="amber">غير مسندة</Badge> },
            { header: 'تاريخ الإسناد', cell: (x) => formatDate(active.get(x.id)?.assigned_at) },
            { header: 'الإجراءات', cell: (x) => <RowActions>
              <LinkButton onClick={() => setAssigning(x)}>{active.has(x.id) ? 'تغيير المجموعة' : 'إسناد لمجموعة'}</LinkButton>
              {active.has(x.id) && <LinkButton danger onClick={() => setEnding(active.get(x.id))}>إنهاء</LinkButton>}
              <LinkButton onClick={() => setHistory(x)}>السجل</LinkButton>
            </RowActions> },
          ]} />
          {assigning && <AssignForm family={assigning} groups={groups.data!} current={active.get(assigning.id)} onClose={() => setAssigning(undefined)} />}
          {editingGroup !== undefined && <GroupDialog key={editingGroup?.id ?? 'new'} group={editingGroup ?? undefined}
            profiles={profiles.data!} members={editingGroup ? members.data!.filter((m) => m.group_id === editingGroup.id) : []}
            onClose={() => setEditingGroup(undefined)} />}
          {history && <Modal title={`سجل إسناد: ${history.display_name}`} onClose={() => setHistory(undefined)}>
            <DataTable empty="لا يوجد سجل إسناد" rowKey={(a) => a.id}
              rows={assignments.data!.filter((a) => a.family_id === history.id).sort((a, b) => b.assigned_at.localeCompare(a.assigned_at))}
              columns={[
                { header: 'المجموعة', cell: (a) => groupById.get(a.group_id)?.name ?? '—' },
                { header: 'من', cell: (a) => formatDate(a.assigned_at) },
                { header: 'إلى', cell: (a) => a.unassigned_at ? formatDate(a.unassigned_at) : <Badge tone="green">حالي</Badge> },
                { header: 'ملاحظات', cell: (a) => a.notes ?? '—' },
              ]} />
          </Modal>}
        </>
      }}
    </Ready>
    {deletingGroup && <ConfirmDialog open title="حذف مجموعة خدام" message={`سيتم حذف المجموعة «${deletingGroup.name}» وسجل إسناداتها التاريخي. لن يتم الحذف إذا كان بها أسر مسندة حاليًا؛ انقل الأسر أو أنهِ إسنادها أولًا. هل تريد المتابعة؟`} confirmLabel="حذف المجموعة" onCancel={() => setDeletingGroup(undefined)} onConfirm={() => deleteGroup.mutate(deletingGroup)} />}
    {ending && <ConfirmDialog open title="إنهاء الإسناد" message="ستصبح الأسرة غير مسندة لأي مجموعة. هل تريد المتابعة؟"
      confirmLabel="إنهاء الإسناد" onCancel={() => setEnding(undefined)} onConfirm={() => { end.mutate(ending); setEnding(undefined) }} />}
  </div>
}