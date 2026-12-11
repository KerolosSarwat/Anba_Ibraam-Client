import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { DataTable } from '../../components/ui/DataTable'
import type { Field, OutputValues } from '../../components/ui/fields'
import { FormDialog } from '../../components/ui/FormDialog'
import { Badge, LINK, LinkButton, PageHeader, Ready } from '../../components/ui/page'
import { insertRow, touched, updateRow, useSave, useTable } from '../../lib/data'
import { num } from '../../lib/format'
import { db } from '../../lib/supabase'
import type { Profile } from '../../types/db'
import { toOptions } from '../../types/labels'
import { ROLE_LABELS, ROLES, type Role } from '../../types/roles'
import { useCurrentUser } from '../auth/context'
import { CreateServantDialog } from './CreateServantDialog'

function ServantForm({ profile, roles, self, onClose }: { profile: Profile; roles: Role[]; self: boolean; onClose: () => void }) {
  const current = ROLES.find((r) => roles.includes(r))
  const save = useSave(async ({ role, is_active, ...v }: OutputValues) => {
    // لا يغير المسؤول دوره أو حالته بنفسه حتى لا يفقد الوصول
    await updateRow('profiles', profile.id, { ...v, ...(self ? {} : { is_active }), ...touched() })
    if (!self && role && role !== current) {
      // نضيف الدور الجديد أولًا ثم نزيل القديم
      if (!roles.includes(role as Role)) await insertRow('user_roles', { user_id: profile.id, role })
      const { error } = await db().from('user_roles').delete().eq('user_id', profile.id).neq('role', role as string)
      if (error) throw error
    }
    onClose()
  })
  const fields: Field[] = [
    { name: 'full_name', label: 'الاسم', required: true },
    { name: 'phone', label: 'الموبايل', type: 'tel' },
    ...(self ? [] : [
      { name: 'role', label: 'الدور', type: 'select', required: true, options: toOptions(ROLE_LABELS) },
      { name: 'is_active', label: 'حساب نشط', type: 'checkbox' },
    ] satisfies Field[]),
  ]
  return <FormDialog title="تعديل بيانات خادم" fields={fields} initial={{ ...profile, role: current }}
    pending={save.isPending} onClose={onClose} onSubmit={(v) => save.mutate(v)} />
}

export function ServantsPage() {
  const user = useCurrentUser()
  const admin = user.role === 'admin'
  const profiles = useTable('profiles')
  const roles = useTable('user_roles')
  const assignments = useTable('family_assignments', { unassigned_at: null })
  const [editing, setEditing] = useState<Profile>()
  const [creating, setCreating] = useState(false)
  const rolesOf = (id: string) => (roles.data ?? []).filter((r) => r.user_id === id).map((r) => r.role)

  return (
    <div className="grid gap-4">
      <PageHeader title="إدارة الخدام"><Link to="/assignments" className={LINK}>إسناد الأسر</Link></PageHeader>
      {admin && <Button className="justify-self-start" onClick={() => setCreating(true)}>إضافة خادم جديد</Button>}
      <p className="rounded-lg bg-brand-50 p-3 text-sm">
        {admin
          ? 'يمكنك إنشاء حساب خادم جديد من هنا، وسيُضاف تلقائيًا بدور خادم. ويمكنك تغيير دوره أو إسناد الأسر له بعد الإنشاء.'
          : 'عرض بيانات الخدام متاح للمشرف، أما إنشاء الحسابات وتعديل الأدوار فمتاح لمسؤول النظام فقط.'}
      </p>
      <Ready queries={[profiles, roles, assignments]}>
        {() => (
          <DataTable rows={[...profiles.data!].sort((a, b) => a.full_name.localeCompare(b.full_name, 'ar'))} rowKey={(p) => p.id} empty="لا يوجد خدام" columns={[
            { header: 'الاسم', cell: (p) => <b>{p.full_name}</b> },
            { header: 'الموبايل', cell: (p) => <bdi dir="ltr">{p.phone ?? '—'}</bdi> },
            { header: 'الدور', cell: (p) => rolesOf(p.id).map((r) => ROLE_LABELS[r]).join('، ') || <Badge tone="amber">بدون دور</Badge> },
            { header: 'الحالة', cell: (p) => <Badge tone={p.is_active ? 'green' : 'gray'}>{p.is_active ? 'نشط' : 'غير نشط'}</Badge> },
            { header: 'الأسر المسندة', cell: (p) => <Link className={LINK} to={`/families?servant=${p.id}`}>{num(assignments.data!.filter((a) => a.servant_id === p.id).length)} — عرض</Link> },
            ...(admin ? [{ header: 'الإجراءات', cell: (p: Profile) => <LinkButton onClick={() => setEditing(p)}>تعديل</LinkButton> }] : []),
          ]} />
        )}
      </Ready>
      {creating && <CreateServantDialog onClose={() => setCreating(false)} />}
      {editing && <ServantForm profile={editing} roles={rolesOf(editing.id)} self={editing.id === user.id} onClose={() => setEditing(undefined)} />}
    </div>
  )
}
