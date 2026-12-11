import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { DataTable } from '../../components/ui/DataTable'
import { Badge, FilterBar, FilterInput, FilterSelect, LINK, PageHeader, Ready } from '../../components/ui/page'
import { useTable } from '../../lib/data'
import { matches, num, unique } from '../../lib/format'
import { useIsManager } from './access'
import { useCurrentUser } from '../auth/context'
import { FamilyForm } from './FamilyForm'

export function FamiliesPage() {
  const manager = useIsManager()
  const user = useCurrentUser()
  const canCreateFamily = user.role !== 'service_secretary'
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const families = useTable('families')
  const members = useTable('family_members')
  const assignments = useTable('family_group_assignments', { unassigned_at: null })
  const groups = useTable('servant_groups')
  const [f, setF] = useState({ q: '', area: '', status: '', group: params.get('group') ?? '' })
  const set = (key: keyof typeof f) => (value: string) => setF({ ...f, [key]: value })
  const [adding, setAdding] = useState(false)

  return (
    <div className="grid gap-4">
      <PageHeader title="الأسر">
        {canCreateFamily && <Button onClick={() => setAdding(true)}><Plus className="size-4" />إضافة أسرة</Button>}
      </PageHeader>
      <Ready queries={[families, members, assignments, groups]}>
        {() => {
          const groupOf = new Map(assignments.data!.map((a) => [a.family_id, a.group_id]))
          const groupNames = new Map(groups.data!.map((g) => [g.id, g.name]))
          const rows = families.data!.filter((x) => {
            const own = members.data!.filter((m) => m.family_id === x.id)
            return (matches(f.q, x.display_name, x.family_code) || own.some((m) => matches(f.q, m.full_name) || matches(f.q, m.phone)))
              && (!f.area || x.area === f.area) && (!f.status || x.is_active === (f.status === 'active'))
              && (!f.group || (f.group === 'none' ? !groupOf.has(x.id) : groupOf.get(x.id) === f.group))
          }).sort((a, b) => a.display_name.localeCompare(b.display_name, 'ar'))
          return (
            <>
              <FilterBar>
                <FilterInput label="بحث بالأسرة أو اسم فرد أو الكود أو الموبايل" value={f.q} onChange={set('q')} />
                <FilterSelect label="المنطقة" value={f.area} onChange={set('area')} options={unique(families.data!.map((x) => x.area)).map((a) => ({ value: a, label: a }))} />
                <FilterSelect label="الحالة" value={f.status} onChange={set('status')} options={[{ value: 'active', label: 'نشطة' }, { value: 'inactive', label: 'غير نشطة' }]} />
                {manager && <FilterSelect label="مجموعة الخدام" value={f.group} onChange={set('group')} options={[{ value: 'none', label: 'غير مسندة' }, ...groups.data!.map((g) => ({ value: g.id, label: g.name }))]} />}
              </FilterBar>
              <DataTable key={JSON.stringify(f)} rows={rows} rowKey={(x) => x.id} empty={families.data!.length ? 'لا توجد أسر مطابقة' : 'لا توجد أسر متاحة لك بعد'} columns={[
                { header: 'الكود', cell: (x) => <bdi>{x.family_code ?? '—'}</bdi> },
                { header: 'اسم الأسرة', cell: (x) => <b>{x.display_name}</b> },
                { header: 'المنطقة', cell: (x) => x.area ?? '—' },
                { header: 'المجموعة', cell: (x) => (groupOf.has(x.id) ? groupNames.get(groupOf.get(x.id)!) ?? '—' : manager ? <Badge tone="amber">غير مسندة</Badge> : '—') },
                { header: 'الأفراد', cell: (x) => num(members.data!.filter((m) => m.family_id === x.id).length) },
                { header: 'الحالة', cell: (x) => <Badge tone={x.is_active ? 'green' : 'gray'}>{x.is_active ? 'نشطة' : 'غير نشطة'}</Badge> },
                { header: 'الملف', cell: (x) => <Link className={LINK} to={`/families/${x.id}`}>فتح الملف</Link> },
              ]} />
            </>
          )
        }}
      </Ready>
      {adding && <FamilyForm onClose={() => setAdding(false)} onSaved={(x) => navigate(`/families/${x.id}`)} />}
    </div>
  )
}
