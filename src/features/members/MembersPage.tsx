import { useState } from 'react'
import { FilterBar, FilterInput, FilterSelect, PageHeader, Ready } from '../../components/ui/page'
import { useTable } from '../../lib/data'
import { byId, isStudent, latestByMember } from '../../lib/domain'
import { matches, unique } from '../../lib/format'
import { GENDER, LIFE, toOptions } from '../../types/labels'
import { useCanEditMembers } from '../families/access'
import { MembersTable } from './MembersTable'

export function MembersPage() {
  const members = useTable('family_members')
  const families = useTable('families')
  const education = useTable('education_records')
  const employment = useTable('employment_records')
  const canEdit = useCanEditMembers()
  const [f, setF] = useState({ q: '', gender: '', life: '', activity: '', area: '' })
  const set = (key: keyof typeof f) => (value: string) => setF({ ...f, [key]: value })

  return (
    <div className="grid gap-4">
      <PageHeader title="أفراد الأسر" />
      <p className="text-sm text-slate-500">لإضافة فرد افتح ملف الأسرة.</p>
      <Ready queries={[members, families, education, employment]}>
        {() => {
          const familyMap = byId(families.data)
          const edu = latestByMember(education.data!)
          const work = latestByMember(employment.data!)
          const rows = members.data!.filter((m) => {
            const family = familyMap.get(m.family_id)
            return matches(f.q, m.full_name, m.phone, family?.display_name, family?.family_code)
              && (!f.gender || m.gender === f.gender) && (!f.life || m.life_status === f.life)
              && (!f.area || family?.area === f.area)
              && (!f.activity || (m.life_status === 'living' && (f.activity === 'student' ? isStudent(edu.get(m.id)) : !!work.get(m.id)?.is_employed)))
          }).sort((a, b) => a.full_name.localeCompare(b.full_name, 'ar'))
          return (
            <>
              <FilterBar>
                <FilterInput label="بحث بالاسم أو الموبايل أو الأسرة" value={f.q} onChange={set('q')} />
                <FilterSelect label="المنطقة" value={f.area} onChange={set('area')} options={unique(families.data!.map((x) => x.area)).map((a) => ({ value: a, label: a }))} />
                <FilterSelect label="الجنس" value={f.gender} onChange={set('gender')} options={toOptions(GENDER)} />
                <FilterSelect label="الحالة" value={f.life} onChange={set('life')} options={toOptions(LIFE)} />
                <FilterSelect label="طالب / يعمل" value={f.activity} onChange={set('activity')} options={[{ value: 'student', label: 'طالب' }, { value: 'employed', label: 'يعمل' }]} />
              </FilterBar>
              <MembersTable key={JSON.stringify(f)} members={rows} families={families.data} education={education.data!} employment={employment.data!} canEdit={(m) => canEdit(m.family_id)} />
            </>
          )
        }}
      </Ready>
    </div>
  )
}
