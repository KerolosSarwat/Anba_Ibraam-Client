import { ageFrom } from '../../../../lib/format'
import { INSTITUTION, label, GENDER, LIFE, MARITAL, RELATIONSHIP, STAGE, VISIT_TYPE } from '../../../../types/labels'
import type { Tables } from '../../../../types/db'
import { cairoDate } from '../../core/dates'
import type { CellValue, ReportContent, ReportSection, Row } from '../../core/model'

/** أقسام اختيارية. الدخل والهاتف والملاحظات لا تظهر إلا بطلب صريح. */
export const SECTION_OPTIONS = [
  { value: 'members', label: 'الأفراد' },
  { value: 'education', label: 'التعليم' },
  { value: 'employment', label: 'العمل' },
  { value: 'visits', label: 'الافتقاد' },
  { value: 'assistance', label: 'المساعدات' },
  { value: 'clothing', label: 'ملابس العيد' },
  { value: 'income', label: 'إظهار الدخل (حساس)' },
  { value: 'phones', label: 'إظهار أرقام الهاتف' },
  { value: 'notes', label: 'إظهار الملاحظات' },
] as const
export const DEFAULT_SECTIONS = ['members', 'education', 'employment', 'visits', 'assistance', 'clothing']

type P<T extends keyof Tables, K extends keyof Tables[T]> = Pick<Tables[T], K>
export type FamilyRow = P<'families', 'id' | 'family_code' | 'display_name' | 'address' | 'area' | 'notes' | 'is_active' | 'created_at'>
export type MemberRow = P<'family_members', 'id' | 'full_name' | 'birth_date' | 'gender' | 'relationship' | 'relationship_note'
  | 'is_head_of_family' | 'life_status' | 'marital_status' | 'phone' | 'lives_with_family' | 'notes' | 'created_at'>
export type EducationRow = P<'education_records', 'member_id' | 'education_stage' | 'grade' | 'class_section' | 'school_name'
  | 'institution_type' | 'university_name' | 'faculty' | 'department' | 'academic_year' | 'needs_study_assistance' | 'notes' | 'created_at'>
export type EmploymentRow = P<'employment_records', 'member_id' | 'is_employed' | 'job_title' | 'employer' | 'monthly_income' | 'currency' | 'other_income' | 'created_at'>
export type VisitRow = P<'visits', 'id' | 'visited_by' | 'visit_date' | 'visit_type' | 'persons_met' | 'summary' | 'needs' | 'notes' | 'created_at'>
export type AssistanceRow = P<'assistance_records', 'id' | 'member_id' | 'assistance_type_id' | 'assistance_date' | 'monetary_value'
  | 'currency' | 'quantity' | 'description' | 'delivered_by' | 'source' | 'notes' | 'created_at'>
export type ItemRow = P<'assistance_items', 'assistance_record_id' | 'item_name' | 'quantity' | 'unit'>
export type MeasurementRow = P<'clothing_measurements', 'member_id' | 'measurement_definition_id' | 'value_text' | 'value_numeric' | 'recorded_at' | 'created_at'>
export type DefinitionRow = P<'measurement_definitions', 'id' | 'name' | 'unit'>

/** ما تجلبه طبقة البيانات؛ الأقسام غير المطلوبة تبقى undefined ولا تُجلب أصلًا */
export type FamilyData = {
  family: FamilyRow
  members: MemberRow[]
  currentServantIds: string[]
  /** أسماء الخدام الظاهرة تحت RLS: الخادم لا يرى إلا نفسه */
  servantNames: Map<string, string>
  education?: EducationRow[]
  employment?: EmploymentRow[]
  visits?: VisitRow[]
  assistance?: AssistanceRow[]
  items?: ItemRow[]
  assistanceTypes?: Map<string, string>
  measurements?: MeasurementRow[]
  definitions?: DefinitionRow[]
}
export type FamilyOptions = { sections: string[]; period: { from: string | null; to: string | null }; now: Date }

const YES = 'نعم'
const NO = 'لا'
const OTHER_SERVANT = 'خادم آخر'
const UNKNOWN_SIZE = 'مقاس غير معروف'
const yesNo = (v: boolean) => (v ? YES : NO)
const dateOnly = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : cairoDate(v))
const text = (v: string | null | undefined): string | null => (v && v.trim() ? v.trim() : null)
const joinText = (...parts: (string | null | undefined)[]) => parts.map(text).filter((p) => p !== null).join(' — ') || null
const money = (amount: number | null, currency: string): CellValue => (amount === null ? null : { amount: Number(amount), currency })

function latest<T extends { member_id: string; created_at: string }>(rows: T[]) {
  const map = new Map<string, T>()
  for (const r of rows) {
    const old = map.get(r.member_id)
    if (!old || r.created_at > old.created_at) map.set(r.member_id, r)
  }
  return map
}

function sumByCurrency(items: { amount: number | null; currency: string }[]) {
  const totals = new Map<string, number>()
  for (const i of items) if (i.amount !== null) totals.set(i.currency, (totals.get(i.currency) ?? 0) + Number(i.amount))
  return [...totals].sort(([a], [b]) => a.localeCompare(b))
}

const AGE_GROUPS: [string, (age: number) => boolean][] = [
  ['أقل من 6 سنوات', (a) => a < 6], ['من 6 إلى 12', (a) => a >= 6 && a <= 12], ['من 13 إلى 17', (a) => a >= 13 && a <= 17],
  ['من 18 إلى 59', (a) => a >= 18 && a <= 59], ['60 فأكثر', (a) => a >= 60],
]

export function buildFamilyReport(data: FamilyData, options: FamilyOptions): ReportContent {
  const { family, members } = data
  const on = (s: string) => options.sections.includes(s)
  const memberName = new Map(members.map((m) => [m.id, m.full_name]))
  const servant = (id: string | null) => (id ? (data.servantNames.get(id) ?? OTHER_SERVANT) : null)
  const periodText = options.period.from || options.period.to ? 'ضمن الفترة المحددة' : 'كل السجلات'
  const sections: ReportSection[] = []

  // ترتيب ثابت: رب الأسرة أولًا ثم حسب التسجيل
  const ordered = [...members].sort((a, b) =>
    Number(b.is_head_of_family) - Number(a.is_head_of_family) || a.created_at.localeCompare(b.created_at) || a.full_name.localeCompare(b.full_name, 'ar'))

  // ----- بيانات الأسرة
  const names = data.currentServantIds.map((id) => servant(id)!)
  sections.push({
    kind: 'details', id: 'family', title: 'بيانات الأسرة',
    items: [
      { label: 'اسم الأسرة', type: 'text', value: text(family.display_name) },
      { label: 'كود الأسرة', type: 'text', value: text(family.family_code) },
      { label: 'المنطقة', type: 'text', value: text(family.area) },
      { label: 'العنوان', type: 'text', value: text(family.address) },
      { label: 'الحالة', type: 'text', value: family.is_active ? 'نشطة' : 'غير نشطة' },
      { label: 'تاريخ التسجيل', type: 'date', value: dateOnly(family.created_at) },
      { label: 'الخادم المسؤول حاليًا', type: 'text', value: names.length ? names.join('، ') : 'غير مسندة' },
    ],
  })

  // ----- مؤشرات
  const metrics: { label: string; value: CellValue; type: 'number' | 'date' | 'money'; basis: string }[] = [
    { label: 'عدد الأفراد', value: members.length, type: 'number', basis: 'كل أفراد الأسرة المسجلين' },
    { label: 'على قيد الحياة', value: members.filter((m) => m.life_status === 'living').length, type: 'number', basis: 'من إجمالي الأفراد المسجلين' },
  ]
  if (on('visits') && data.visits) {
    const last = data.visits.map((v) => v.visit_date).sort().at(-1) ?? null
    metrics.push({ label: 'عدد الزيارات', value: data.visits.length, type: 'number', basis: periodText },
      { label: 'آخر زيارة', value: last, type: 'date', basis: periodText })
  }
  if (on('assistance') && data.assistance) {
    metrics.push({ label: 'عدد سجلات المساعدات', value: data.assistance.length, type: 'number', basis: periodText })
    for (const [currency, amount] of sumByCurrency(data.assistance.map((a) => ({ amount: a.monetary_value, currency: a.currency }))))
      metrics.push({ label: `إجمالي القيمة المالية (${currency})`, value: { amount, currency }, type: 'money',
        basis: `من سجلات لها قيمة مالية مسجلة فقط، ${periodText}` })
  }
  sections.push({ kind: 'metrics', id: 'metrics', title: 'ملخص', items: metrics })

  if (on('members')) {
    const count = (pick: (m: MemberRow) => string | null) => {
      const counts = new Map<string, number>()
      for (const m of members) { const k = pick(m) ?? 'غير مسجل'; counts.set(k, (counts.get(k) ?? 0) + 1) }
      return [...counts].map(([label, count]) => ({ label, count }))
    }
    if (members.length) {
      sections.push({ kind: 'distribution', id: 'gender', title: 'الأفراد حسب النوع', total: members.length,
        basis: `من إجمالي ${members.length} فردًا`, items: count((m) => label(GENDER, m.gender)) })
      const ages = members.map((m) => ageFrom(m.birth_date, options.now))
      sections.push({ kind: 'distribution', id: 'ages', title: 'الأفراد حسب الفئة العمرية', total: members.length,
        basis: `من إجمالي ${members.length} فردًا، ومن بلا تاريخ ميلاد في «غير مسجل»`,
        items: [...AGE_GROUPS.map(([label, test]) => ({ label, count: ages.filter((a) => a !== null && test(a)).length })),
          { label: 'غير مسجل', count: ages.filter((a) => a === null).length }].filter((i) => i.count > 0) })
    }
    const columns: { key: string; label: string; type: 'text' | 'number' | 'date' }[] = [
      { key: 'name', label: 'الاسم', type: 'text' }, { key: 'rel', label: 'الصلة', type: 'text' }, { key: 'gender', label: 'النوع', type: 'text' },
      { key: 'birth', label: 'تاريخ الميلاد', type: 'date' }, { key: 'age', label: 'السن', type: 'number' },
      { key: 'marital', label: 'الحالة الاجتماعية', type: 'text' }, { key: 'life', label: 'الحالة', type: 'text' }, { key: 'with', label: 'يقيم مع الأسرة', type: 'text' },
    ]
    if (on('phones')) columns.push({ key: 'phone', label: 'الهاتف', type: 'text' })
    if (on('notes')) columns.push({ key: 'notes', label: 'ملاحظات', type: 'text' })
    sections.push({
      kind: 'table', id: 'members', title: 'الأفراد', emptyText: 'لا يوجد أفراد مسجلون لهذه الأسرة.', columns,
      rows: ordered.map((m): Row => ({
        name: m.full_name,
        rel: joinText(m.is_head_of_family ? 'رب الأسرة' : label(RELATIONSHIP, m.relationship), m.relationship_note),
        gender: label(GENDER, m.gender), birth: m.birth_date, age: ageFrom(m.birth_date, options.now),
        marital: m.marital_status ? label(MARITAL, m.marital_status) : null, life: label(LIFE, m.life_status), with: yesNo(m.lives_with_family),
        phone: text(m.phone), notes: text(m.notes),
      })),
    })
  }

  if (on('education')) {
    const current = latest(data.education ?? [])
    const withRecord = ordered.filter((m) => current.has(m.id))
    const columns: { key: string; label: string; type: 'text' }[] = [
      { key: 'name', label: 'الفرد', type: 'text' }, { key: 'inst', label: 'نوع المؤسسة', type: 'text' }, { key: 'stage', label: 'المرحلة', type: 'text' },
      { key: 'grade', label: 'الصف', type: 'text' }, { key: 'school', label: 'المدرسة / الجامعة', type: 'text' }, { key: 'faculty', label: 'الكلية / القسم', type: 'text' },
      { key: 'year', label: 'العام الدراسي', type: 'text' }, { key: 'help', label: 'يحتاج دعمًا دراسيًا', type: 'text' },
    ]
    if (on('notes')) columns.push({ key: 'notes', label: 'ملاحظات', type: 'text' })
    sections.push({
      kind: 'table', id: 'education', title: 'التعليم', emptyText: 'لا توجد سجلات تعليم.', columns,
      rows: withRecord.map((m): Row => {
        const e = current.get(m.id)!
        return {
          name: m.full_name, inst: e.institution_type ? label(INSTITUTION, e.institution_type) : null, stage: e.education_stage ? label(STAGE, e.education_stage) : null,
          grade: joinText(e.grade, e.class_section), school: joinText(e.school_name, e.university_name), faculty: joinText(e.faculty, e.department),
          year: text(e.academic_year), help: yesNo(e.needs_study_assistance), notes: text(e.notes),
        }
      }),
      totals: [{ label: 'أفراد بلا سجل تعليم', value: members.length - withRecord.length, type: 'number' }],
    })
  }

  if (on('employment')) {
    const current = latest(data.employment ?? [])
    const withRecord = ordered.filter((m) => current.has(m.id))
    const showIncome = on('income')
    const columns: { key: string; label: string; type: 'text' | 'money' }[] = [
      { key: 'name', label: 'الفرد', type: 'text' }, { key: 'employed', label: 'يعمل', type: 'text' },
      { key: 'job', label: 'الوظيفة', type: 'text' }, { key: 'employer', label: 'جهة العمل', type: 'text' },
    ]
    if (showIncome) columns.push({ key: 'income', label: 'الدخل الشهري', type: 'money' }, { key: 'other', label: 'دخل آخر', type: 'money' })
    // نفس قاعدة التطبيق: أحدث سجل للأحياء المقيمين مع الأسرة فقط
    const counted = members.filter((m) => m.life_status === 'living' && m.lives_with_family).flatMap((m) => {
      const r = current.get(m.id)
      return r && (r.monthly_income !== null || r.other_income !== null)
        ? [{ amount: Number(r.is_employed ? (r.monthly_income ?? 0) : 0) + Number(r.other_income ?? 0), currency: r.currency }] : []
    })
    sections.push({
      kind: 'table', id: 'employment', title: 'العمل', emptyText: 'لا توجد سجلات عمل.', columns,
      rows: withRecord.map((m): Row => {
        const r = current.get(m.id)!
        return {
          name: m.full_name, employed: yesNo(r.is_employed), job: text(r.job_title), employer: text(r.employer),
          income: r.is_employed ? money(r.monthly_income, r.currency) : null, other: money(r.other_income, r.currency),
        }
      }),
      totals: [
        { label: 'أفراد بلا سجل عمل', value: members.length - withRecord.length, type: 'number' },
        ...(showIncome ? sumByCurrency(counted).map(([currency, amount]) => ({
          label: `إجمالي دخل الأسرة الشهري (${currency}) — للأحياء المقيمين مع الأسرة، من سجلات لها دخل مسجل`,
          value: { amount, currency }, type: 'money' as const })) : []),
      ],
    })
  }

  if (on('visits')) {
    const rows = [...(data.visits ?? [])].sort((a, b) => b.visit_date.localeCompare(a.visit_date) || b.created_at.localeCompare(a.created_at))
    const columns: { key: string; label: string; type: 'text' | 'date' }[] = [
      { key: 'date', label: 'التاريخ', type: 'date' }, { key: 'type', label: 'النوع', type: 'text' }, { key: 'by', label: 'الخادم', type: 'text' },
      { key: 'met', label: 'من قابلهم', type: 'text' }, { key: 'summary', label: 'الملخص', type: 'text' }, { key: 'needs', label: 'الاحتياجات', type: 'text' },
    ]
    if (on('notes')) columns.push({ key: 'notes', label: 'ملاحظات', type: 'text' })
    sections.push({
      kind: 'table', id: 'visits', title: 'الافتقاد', emptyText: 'لا توجد زيارات مسجلة.', columns,
      rows: rows.map((v): Row => ({
        date: v.visit_date, type: label(VISIT_TYPE, v.visit_type), by: servant(v.visited_by), met: text(v.persons_met),
        summary: text(v.summary), needs: text(v.needs), notes: text(v.notes),
      })),
    })
  }

  if (on('assistance')) {
    const items = new Map<string, string[]>()
    for (const i of data.items ?? []) {
      const quantity = i.quantity !== null ? ` × ${Number(i.quantity)}${i.unit ? ` ${i.unit}` : ''}` : i.unit ? ` (${i.unit})` : ''
      items.set(i.assistance_record_id, [...(items.get(i.assistance_record_id) ?? []), `${i.item_name}${quantity}`])
    }
    const rows = [...(data.assistance ?? [])].sort((a, b) => b.assistance_date.localeCompare(a.assistance_date) || b.created_at.localeCompare(a.created_at))
    const columns: { key: string; label: string; type: 'text' | 'date' | 'money' | 'number' }[] = [
      { key: 'date', label: 'التاريخ', type: 'date' }, { key: 'type', label: 'نوع المساعدة', type: 'text' }, { key: 'who', label: 'المستفيد', type: 'text' },
      { key: 'value', label: 'القيمة المالية', type: 'money' }, { key: 'qty', label: 'الكمية', type: 'number' }, { key: 'items', label: 'الأصناف', type: 'text' },
      { key: 'desc', label: 'الوصف', type: 'text' }, { key: 'source', label: 'المصدر', type: 'text' }, { key: 'by', label: 'سلّمها', type: 'text' },
    ]
    if (on('notes')) columns.push({ key: 'notes', label: 'ملاحظات', type: 'text' })
    sections.push({
      kind: 'table', id: 'assistance', title: 'المساعدات', emptyText: 'لا توجد مساعدات مسجلة.', columns,
      rows: rows.map((a): Row => ({
        date: a.assistance_date, type: data.assistanceTypes?.get(a.assistance_type_id) ?? null,
        // المستفيد المسجل خارج أفراد الأسرة لا نعرض اسمه
        who: a.member_id === null ? 'الأسرة كلها' : (memberName.get(a.member_id) ?? 'غير محدد'),
        value: money(a.monetary_value, a.currency), qty: a.quantity !== null ? Number(a.quantity) : null,
        items: items.get(a.id)?.join('، ') ?? null, desc: text(a.description), source: text(a.source), by: servant(a.delivered_by), notes: text(a.notes),
      })),
      // الكميات لا تُجمع لاختلاف وحداتها؛ تُجمع القيمة المالية لكل عملة فقط
      totals: sumByCurrency(rows.map((a) => ({ amount: a.monetary_value, currency: a.currency }))).map(([currency, amount]) => ({
        label: `إجمالي القيمة المالية (${currency})`, value: { amount, currency }, type: 'money' as const })),
    })
  }

  if (on('clothing')) {
    const defs = new Map((data.definitions ?? []).map((d) => [d.id, d]))
    const newest = new Map<string, MeasurementRow>()
    const stamp = (m: MeasurementRow) => `${m.recorded_at}|${m.created_at}`
    for (const m of data.measurements ?? []) {
      const key = `${m.member_id}|${m.measurement_definition_id}`
      const old = newest.get(key)
      if (!old || stamp(m) > stamp(old)) newest.set(key, m)
    }
    const sizeName = (r: MeasurementRow) => defs.get(r.measurement_definition_id)?.name ?? UNKNOWN_SIZE
    const rows: Row[] = []
    for (const m of ordered) {
      for (const [, rec] of [...newest].filter(([k]) => k.startsWith(`${m.id}|`)).sort(([, a], [, b]) =>
        sizeName(a).localeCompare(sizeName(b), 'ar'))) {
        const def = defs.get(rec.measurement_definition_id)
        const value = rec.value_text ?? (rec.value_numeric !== null ? String(Number(rec.value_numeric)) : null)
        rows.push({ name: m.full_name, size: sizeName(rec), value: value && def?.unit ? `${value} ${def.unit}` : value, date: dateOnly(rec.recorded_at) })
      }
    }
    sections.push({
      kind: 'table', id: 'clothing', title: 'ملابس العيد', emptyText: 'لا توجد مقاسات مسجلة.',
      columns: [{ key: 'name', label: 'الفرد', type: 'text' }, { key: 'size', label: 'المقاس', type: 'text' }, { key: 'value', label: 'القيمة', type: 'text' }, { key: 'date', label: 'تاريخ التسجيل', type: 'date' }],
      rows,
    })
  }

  if (on('notes')) {
    sections.push({ kind: 'notes', id: 'notes', title: 'ملاحظات الأسرة', paragraphs: [text(family.notes) ?? 'لا توجد ملاحظات مسجلة للأسرة.'] })
  }

  const reading = [
    'الشرطة (—) أو الخلية الفارغة تعني «غير مسجل».',
    ...(on('education') || on('employment') ? ['التعليم والعمل: يُعرض أحدث سجل لكل فرد، والأفراد الذين لا سجل لهم مذكورون في ملخص الجدول.'] : []),
    ...(on('assistance') ? ['المساعدات: القيمة المالية تُجمع لكل عملة على حدة من السجلات التي لها قيمة مسجلة، ولا تُجمع الكميات لاختلاف وحداتها.'] : []),
    ...(on('clothing') ? ['ملابس العيد: يُعرض أحدث قياس لكل مقاس لكل فرد.'] : []),
  ]
  sections.push({ kind: 'notes', id: 'reading', title: 'كيف تُقرأ البيانات', paragraphs: reading })

  // الصفوف تحمل أعمدتها الظاهرة فقط: لا حقل مخفي (هاتف، دخل، ملاحظات) يبقى داخل المستند
  const visible = sections.map((s): ReportSection => s.kind !== 'table' ? s : {
    ...s, rows: s.rows.map((r): Row => Object.fromEntries(s.columns.map((c) => [c.key, r[c.key] ?? null]))),
  })
  // الأسرة الموجودة مستند حقيقي حتى لو لم تُسجَّل لها أقسام
  return { sections: visible, empty: false, subtitle: `${family.display_name}${family.family_code ? ` (${family.family_code})` : ''}` }
}
