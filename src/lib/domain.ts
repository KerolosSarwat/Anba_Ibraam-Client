import type { Education, Employment, Family, Measurement, Member, Profile } from '../types/db'
import { sumByCurrency } from './format'

export const byId = <T extends { id: string }>(rows: T[] | undefined) => new Map((rows ?? []).map((r) => [r.id, r]))

/** أحدث سجل لكل فرد */
export function latestByMember<T extends { member_id: string; created_at: string }>(rows: T[]) {
  const map = new Map<string, T>()
  for (const r of rows) {
    const old = map.get(r.member_id)
    if (!old || r.created_at > old.created_at) map.set(r.member_id, r)
  }
  return map
}

export function isStudent(e: Education | undefined) {
  if (!e || e.institution_type === 'none') return false
  return !!(e.institution_type || e.school_name || e.university_name || e.education_stage)
}

/** يعتمد على أحدث سجل عمل لكل فرد حي مقيم مع الأسرة، ولا يُخزن */
export function familyIncome(members: Member[], records: Employment[]) {
  const latest = latestByMember(records)
  const used = members.filter((m) => m.life_status === 'living' && m.lives_with_family)
    .map((m) => latest.get(m.id)).filter((r) => r !== undefined)
    .filter((r) => r.monthly_income != null || r.other_income != null)
  return {
    count: used.length,
    totals: sumByCurrency(used.map((r) => ({
      amount: Number((r.is_employed ? r.monthly_income : 0) ?? 0) + Number(r.other_income ?? 0), currency: r.currency,
    }))),
  }
}

/** أحدث قياس لكل (فرد، نوع مقاس) دون حذف التاريخ */
export function latestMeasurements(rows: Measurement[]) {
  const map = new Map<string, Measurement>()
  const stamp = (m: Measurement) => `${m.recorded_at}|${m.created_at}`
  for (const r of rows) {
    const key = `${r.member_id}|${r.measurement_definition_id}`
    const old = map.get(key)
    if (!old || stamp(r) > stamp(old)) map.set(key, r)
  }
  return map
}
export const measurementValue = (m: Measurement | undefined) =>
  m ? (m.value_text ?? (m.value_numeric != null ? String(Number(m.value_numeric)) : '')) : ''

export const familyName = (f: Family | undefined) => (f ? `${f.display_name}${f.family_code ? ` (${f.family_code})` : ''}` : '—')

/** الخادم لا يرى إلا ملفه الشخصي حسب RLS، فتظهر أسماء الآخرين كـ "خادم آخر" */
export const servantName = (profiles: Map<string, Profile>, id: string | null) =>
  id ? (profiles.get(id)?.full_name ?? 'خادم آخر') : '—'
