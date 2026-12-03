import { ReportError } from '../../core/errors'
import { dateRangeFilter, sectionsFilter, textFilter } from '../../core/filters'
import type { DataProvider } from '../../core/registry'
import type { Condition } from '../../core/query'
import { buildFamilyReport, type FamilyData } from './build'

const periodWhere = <C extends string>(column: C, period: { from: string | null; to: string | null }): Condition<C>[] => [
  ...(period.from ? [{ column, op: 'gte' as const, value: period.from }] : []),
  ...(period.to ? [{ column, op: 'lte' as const, value: period.to }] : []),
]

/**
 * يقرأ تحت RLS بالأعمدة المسموحة فقط، ويجلب الأقسام المطلوبة فقط.
 * أسرة لا يراها المستخدم تعود فارغة من قاعدة البيانات فنرفضها كـ «غير موجودة».
 */
export const provideFamilyReport: DataProvider = async ({ query, now }, filters) => {
  const familyId = textFilter(filters, 'family')
  if (!familyId) throw new ReportError('invalid-filters', { fields: { family: 'هذا الفلتر مطلوب' } })
  const sections = sectionsFilter(filters, 'sections')
  const period = dateRangeFilter(filters, 'period')
  const on = (s: string) => sections.includes(s)
  const byFamily = [{ column: 'family_id', op: 'eq', value: familyId }] as const

  const [family] = await query('families', {
    columns: ['family_code', 'display_name', 'address', 'area', 'notes', 'is_active', 'created_at'],
    where: [{ column: 'id', op: 'eq', value: familyId }],
  })
  if (!family) throw new ReportError('not-found')

  const members = await query('family_members', {
    columns: ['full_name', 'birth_date', 'gender', 'relationship', 'relationship_note', 'is_head_of_family', 'life_status',
      'marital_status', 'phone', 'lives_with_family', 'notes', 'created_at'],
    where: byFamily,
  })
  const memberIds = members.map((m) => m.id)
  const forMembers = [{ column: 'member_id', op: 'in', value: memberIds }] as const

  const [assignments, education, employment, visits, assistance, assistanceTypes, measurements, definitions] = await Promise.all([
    query('family_assignments', { columns: ['servant_id'], where: [...byFamily, { column: 'unassigned_at', op: 'isNull' }] }),
    on('education') ? query('education_records', {
      columns: ['member_id', 'education_stage', 'grade', 'class_section', 'school_name', 'institution_type', 'university_name',
        'faculty', 'department', 'academic_year', 'needs_study_assistance', 'notes', 'created_at'], where: forMembers }) : undefined,
    on('employment') ? query('employment_records', {
      columns: ['member_id', 'is_employed', 'job_title', 'employer', 'monthly_income', 'currency', 'other_income', 'created_at'], where: forMembers }) : undefined,
    on('visits') ? query('visits', {
      columns: ['visited_by', 'visit_date', 'visit_type', 'persons_met', 'summary', 'needs', 'notes', 'created_at'],
      where: [...byFamily, ...periodWhere('visit_date', period)] }) : undefined,
    on('assistance') ? query('assistance_records', {
      columns: ['member_id', 'assistance_type_id', 'assistance_date', 'monetary_value', 'currency', 'quantity', 'description', 'delivered_by', 'source', 'notes', 'created_at'],
      where: [...byFamily, ...periodWhere('assistance_date', period)] }) : undefined,
    on('assistance') ? query('assistance_types', { columns: ['name'] }) : undefined,
    on('clothing') ? query('clothing_measurements', {
      columns: ['member_id', 'measurement_definition_id', 'value_text', 'value_numeric', 'recorded_at', 'created_at'], where: forMembers }) : undefined,
    on('clothing') ? query('measurement_definitions', { columns: ['name', 'unit'] }) : undefined,
  ])
  const items = assistance && assistance.length
    ? await query('assistance_items', { columns: ['assistance_record_id', 'item_name', 'quantity', 'unit'],
      where: [{ column: 'assistance_record_id', op: 'in', value: assistance.map((a) => a.id) }] })
    : []

  const servantIds = [...new Set([
    ...assignments.map((a) => a.servant_id),
    ...(visits ?? []).map((v) => v.visited_by),
    ...(assistance ?? []).flatMap((a) => (a.delivered_by ? [a.delivered_by] : [])),
  ])]
  // RLS: الخادم يرى ملفه فقط، فيبقى غيره «خادم آخر»
  const profiles = await query('profiles', { columns: ['full_name'], where: [{ column: 'id', op: 'in', value: servantIds }] })

  const data: FamilyData = {
    family, members, currentServantIds: [...new Set(assignments.map((a) => a.servant_id))],
    servantNames: new Map(profiles.map((p) => [p.id, p.full_name])),
    education, employment, visits, assistance, items,
    assistanceTypes: assistanceTypes && new Map(assistanceTypes.map((t) => [t.id, t.name])),
    measurements, definitions,
  }
  return {
    ...buildFamilyReport(data, { sections, period, now }),
    labels: { families: { [familyId]: `${family.display_name}${family.family_code ? ` (${family.family_code})` : ''}` } },
  }
}
