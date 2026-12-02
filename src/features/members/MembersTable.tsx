import { useState } from 'react'
import { Link } from 'react-router-dom'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { Badge, LINK, LinkButton, RowActions } from '../../components/ui/page'
import { byId, isStudent, latestByMember } from '../../lib/domain'
import { ageFrom, num } from '../../lib/format'
import type { Education, Employment, Family, Member } from '../../types/db'
import { GENDER, LIFE, RELATIONSHIP, label } from '../../types/labels'
import { MemberForm } from './MemberForm'

export function MembersTable({ members, education, employment, families, canEdit }: {
  members: Member[]; education: Education[]; employment: Employment[]
  /** يضيف عمود الأسرة */
  families?: Family[]
  canEdit: (m: Member) => boolean
}) {
  const [editing, setEditing] = useState<Member>()
  const edu = latestByMember(education)
  const work = latestByMember(employment)
  const familyMap = byId(families)
  const columns: Column<Member>[] = [
    { header: 'الاسم', cell: (m) => (<span className="font-semibold">{m.full_name} {m.is_head_of_family && <Badge tone="brand">رب الأسرة</Badge>}</span>) },
    ...(families ? [{ header: 'الأسرة', cell: (m: Member) => <Link className={LINK} to={`/families/${m.family_id}`}>{familyMap.get(m.family_id)?.display_name ?? '—'}</Link> }] : []),
    { header: 'صلة القرابة', cell: (m) => (m.relationship === 'other' && m.relationship_note) || label(RELATIONSHIP, m.relationship) },
    { header: 'السن', cell: (m) => { const a = m.life_status === 'living' ? ageFrom(m.birth_date) : null; return a === null ? '—' : num(a) } },
    { header: 'الجنس', cell: (m) => label(GENDER, m.gender) },
    { header: 'الموبايل', cell: (m) => (m.phone ? <a href={`tel:${m.phone}`}><bdi dir="ltr">{m.phone}</bdi></a> : '—') },
    { header: 'الحالة', cell: (m) => <Badge tone={m.life_status === 'living' ? 'green' : 'gray'}>{label(LIFE, m.life_status)}</Badge> },
    {
      header: 'طالب / يعمل', cell: (m) => {
        if (m.life_status !== 'living') return '—'
        const student = isStudent(edu.get(m.id))
        const employed = work.get(m.id)?.is_employed
        return (<span className="flex flex-wrap gap-1">{student && <Badge tone="amber">طالب</Badge>}{employed && <Badge tone="green">يعمل</Badge>}{!student && !employed && '—'}</span>)
      },
    },
    { header: 'الإجراءات', cell: (m) => (<RowActions><Link className={LINK} to={`/members/${m.id}`}>الملف</Link>{canEdit(m) && <LinkButton onClick={() => setEditing(m)}>تعديل</LinkButton>}</RowActions>) },
  ]
  return (
    <>
      <DataTable rows={members} columns={columns} rowKey={(m) => m.id} empty="لا يوجد أفراد" />
      {editing && <MemberForm familyId={editing.family_id} member={editing} onClose={() => setEditing(undefined)} />}
    </>
  )
}
