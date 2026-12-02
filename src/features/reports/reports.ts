import type { Cell } from '../../lib/csv'
import { byId, isStudent, latestByMember, servantName } from '../../lib/domain'
import { ageFrom, formatDate, inRange, matches } from '../../lib/format'
import type { Assignment, Assistance, AssistanceType, Education, Family, Member, Profile, Visit } from '../../types/db'
import { GENDER, INSTITUTION, LIFE, RELATIONSHIP, STAGE, VISIT_TYPE, label } from '../../types/labels'

export type Data = {
  families: Family[]; members: Member[]; education: Education[]; visits: Visit[]; assistance: Assistance[]
  types: AssistanceType[]; assignments: Assignment[]; profiles: Profile[]
}
export type ReportFilters = { q: string; area: string; servant: string; type: string; gender: string; from: string; to: string }
export type FilterKey = keyof ReportFilters
type Report = { title: string; filters: FilterKey[]; headers: string[]; build: (d: Data, f: ReportFilters) => Cell[][] }

function context(d: Data, f: ReportFilters) {
  const families = byId(d.families)
  const people = byId(d.profiles)
  const current = new Map(d.assignments.filter((a) => !a.unassigned_at).map((a) => [a.family_id, a.servant_id]))
  const familyOk = (id: string) => {
    const x = families.get(id)
    return !!x && (!f.area || x.area === f.area) && (!f.servant || current.get(id) === f.servant)
  }
  return { families, people, current, familyOk, servant: (id: string) => (current.has(id) ? servantName(people, current.get(id)!) : 'غير مسندة') }
}

export const REPORTS: Record<string, Report> = {
  families: {
    title: 'تقرير الأسر', filters: ['q', 'area', 'servant'],
    headers: ['الكود', 'الأسرة', 'المنطقة', 'العنوان', 'الخادم', 'عدد الأفراد', 'الحالة', 'تاريخ الإضافة'],
    build: (d, f) => {
      const c = context(d, f)
      return d.families.filter((x) => c.familyOk(x.id) && matches(f.q, x.display_name, x.family_code))
        .map((x) => [x.family_code, x.display_name, x.area, x.address, c.servant(x.id), d.members.filter((m) => m.family_id === x.id).length, x.is_active ? 'نشطة' : 'غير نشطة', formatDate(x.created_at)])
    },
  },
  members: {
    title: 'تقرير الأفراد', filters: ['q', 'area', 'servant', 'gender'],
    headers: ['كود الأسرة', 'الأسرة', 'الاسم', 'صلة القرابة', 'السن', 'الجنس', 'الموبايل', 'الحالة'],
    build: (d, f) => {
      const c = context(d, f)
      return d.members.filter((m) => c.familyOk(m.family_id) && (!f.gender || m.gender === f.gender) && matches(f.q, m.full_name, c.families.get(m.family_id)?.display_name, m.phone))
        .map((m) => { const x = c.families.get(m.family_id)!; return [x.family_code, x.display_name, m.full_name, label(RELATIONSHIP, m.relationship), m.life_status === 'living' ? ageFrom(m.birth_date) : null, label(GENDER, m.gender), m.phone, label(LIFE, m.life_status)] })
    },
  },
  students: {
    title: 'تقرير الطلاب', filters: ['q', 'area', 'servant', 'gender'],
    headers: ['الأسرة', 'الطالب', 'السن', 'نوع المؤسسة', 'المرحلة', 'الصف / الفرقة', 'المدرسة / الجامعة', 'الكلية', 'يحتاج مساعدة', 'تفاصيل الاحتياج'],
    build: (d, f) => {
      const c = context(d, f)
      const edu = latestByMember(d.education)
      return d.members.filter((m) => m.life_status === 'living' && isStudent(edu.get(m.id)) && c.familyOk(m.family_id) && (!f.gender || m.gender === f.gender)
        && matches(f.q, m.full_name, c.families.get(m.family_id)?.display_name))
        .map((m) => { const e = edu.get(m.id)!; return [c.families.get(m.family_id)!.display_name, m.full_name, ageFrom(m.birth_date), label(INSTITUTION, e.institution_type), label(STAGE, e.education_stage), e.grade, e.school_name ?? e.university_name, e.faculty, e.needs_study_assistance ? 'نعم' : 'لا', e.study_assistance_notes] })
    },
  },
  assistance: {
    title: 'تقرير المساعدات', filters: ['q', 'area', 'servant', 'type', 'from', 'to'],
    headers: ['التاريخ', 'الأسرة', 'المستفيد', 'النوع', 'القيمة', 'العملة', 'الكمية', 'الوصف', 'المصدر', 'قام بالتسليم'],
    build: (d, f) => {
      const c = context(d, f)
      const members = byId(d.members)
      const types = byId(d.types)
      return d.assistance.filter((r) => c.familyOk(r.family_id) && (!f.type || r.assistance_type_id === f.type) && inRange(r.assistance_date, f.from, f.to)
        && matches(f.q, c.families.get(r.family_id)?.display_name, r.description, r.source))
        .sort((a, b) => b.assistance_date.localeCompare(a.assistance_date))
        .map((r) => [formatDate(r.assistance_date), c.families.get(r.family_id)!.display_name, members.get(r.member_id ?? '')?.full_name ?? 'الأسرة', types.get(r.assistance_type_id)?.name, r.monetary_value == null ? null : Number(r.monetary_value), r.currency, r.quantity == null ? null : Number(r.quantity), r.description, r.source, servantName(c.people, r.delivered_by)])
    },
  },
  visits: {
    title: 'تقرير الافتقاد', filters: ['q', 'area', 'servant', 'from', 'to'],
    headers: ['التاريخ', 'الأسرة', 'قام بالزيارة', 'نوع الزيارة', 'من تمت مقابلتهم', 'الملخص', 'الاحتياجات', 'ملاحظات'],
    // فلتر الخادم هنا لمن قام بالزيارة
    build: (d, f) => {
      const c = context(d, { ...f, servant: '' })
      return d.visits.filter((v) => c.familyOk(v.family_id) && (!f.servant || v.visited_by === f.servant) && inRange(v.visit_date, f.from, f.to)
        && matches(f.q, c.families.get(v.family_id)?.display_name, v.summary, v.needs))
        .sort((a, b) => b.visit_date.localeCompare(a.visit_date))
        .map((v) => [formatDate(v.visit_date), c.families.get(v.family_id)!.display_name, servantName(c.people, v.visited_by), label(VISIT_TYPE, v.visit_type), v.persons_met, v.summary, v.needs, v.notes])
    },
  },
  servants: {
    title: 'تقرير الأسر حسب الخادم', filters: ['area', 'servant'],
    headers: ['الخادم', 'كود الأسرة', 'الأسرة', 'المنطقة', 'تاريخ الإسناد', 'آخر افتقاد'],
    build: (d, f) => {
      const c = context(d, f)
      const since = new Map(d.assignments.filter((a) => !a.unassigned_at).map((a) => [a.family_id, a.assigned_at]))
      return d.families.filter((x) => c.familyOk(x.id))
        .sort((a, b) => c.servant(a.id).localeCompare(c.servant(b.id), 'ar') || a.display_name.localeCompare(b.display_name, 'ar'))
        .map((x) => [c.servant(x.id), x.family_code, x.display_name, x.area, formatDate(since.get(x.id)), formatDate(d.visits.filter((v) => v.family_id === x.id).map((v) => v.visit_date).sort().at(-1))])
    },
  },
}
