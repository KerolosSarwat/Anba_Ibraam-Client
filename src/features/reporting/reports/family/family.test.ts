import { describe, expect, it } from 'vitest'
import type { Role } from '../../../../types/roles'
import { ReportError } from '../../core/errors'
import type { ReportTable, RowSource } from '../../core/query'
import { createRegistry, type ReportUser } from '../../core/registry'
import { runReport } from '../../core/run'
import type { ReportDocument, TableSection } from '../../core/model'
import { buildFamilyReport, DEFAULT_SECTIONS, type FamilyData } from './build'
import { familyReport } from './definition'

// بيانات اصطناعية للاختبار فقط
const NID = '29001010101019'
const family = { id: 'f1', family_code: 'F-1', display_name: 'أسرة اختبار', address: 'شارع ١', area: 'شبرا', notes: 'ملاحظة الأسرة', is_active: true, created_at: '2026-01-31T22:30:00Z' }
const member = (over: Record<string, unknown>) => ({
  id: 'm', full_name: 'فرد', birth_date: null, gender: 'male', relationship: 'child', relationship_note: null, is_head_of_family: false,
  life_status: 'living', marital_status: null, phone: '01000000000', lives_with_family: true, notes: 'ملاحظة فرد', created_at: '2026-01-02T00:00:00Z', ...over,
}) as FamilyData['members'][number]
const members = [
  member({ id: 'm1', full_name: 'الابن', created_at: '2026-01-03T00:00:00Z', birth_date: '2020-05-01' }),
  member({ id: 'm2', full_name: 'رب الأسرة', is_head_of_family: true, relationship: 'head', birth_date: '1980-01-01', created_at: '2026-01-04T00:00:00Z' }),
  member({ id: 'm3', full_name: 'المتوفى', life_status: 'deceased', created_at: '2026-01-05T00:00:00Z' }),
  member({ id: 'm4', full_name: 'غير مقيم', lives_with_family: false, created_at: '2026-01-06T00:00:00Z' }),
]
const now = new Date('2026-12-02T10:00:00Z')
const opts = (sections: string[] = DEFAULT_SECTIONS, period = { from: null, to: null } as { from: string | null; to: string | null }) => ({ sections, period, now })
const base = (over: Partial<FamilyData> = {}): FamilyData => ({
  family, members, currentServantIds: ['s1'], servantNames: new Map([['s1', 'الخادم']]), ...over,
})
const table = (doc: { sections: unknown[] }, id: string) => doc.sections.find((s) => (s as { id: string }).id === id) as TableSection | undefined
const all = (doc: unknown) => JSON.stringify(doc)

describe('family report content', () => {
  it('overview: registration date in Cairo time, active servant, empty address kept as missing', () => {
    const doc = buildFamilyReport(base({ family: { ...family, address: '  ' } }), opts())
    const d = doc.sections[0] as { items: { label: string; value: unknown }[] }
    expect(d.items.find((i) => i.label === 'تاريخ التسجيل')?.value).toBe('2026-02-01')
    expect(d.items.find((i) => i.label === 'العنوان')?.value).toBeNull()
    expect(d.items.find((i) => i.label === 'الخادم المسؤول حاليًا')?.value).toBe('الخادم')
    expect(doc.empty).toBe(false)
  })

  it('shows an unassigned family and unknown servants honestly', () => {
    const none = buildFamilyReport(base({ currentServantIds: [] }), opts())
    expect(all(none)).toContain('غير مسندة')
    const other = buildFamilyReport(base({ currentServantIds: ['zzz'] }), opts())
    expect(all(other)).toContain('خادم آخر')
  })

  it('defaults hide phones, notes and income', () => {
    const doc = buildFamilyReport(base({
      employment: [{ member_id: 'm2', is_employed: true, job_title: 'سائق', employer: null, monthly_income: 5000, currency: 'EGP', other_income: null, created_at: '2026-02-01T00:00:00Z' }],
    }), opts())
    const json = all(doc)
    for (const hidden of ['الهاتف', '01000000000', 'ملاحظات', 'ملاحظة فرد', 'ملاحظة الأسرة', 'الدخل الشهري', '5000']) expect(json).not.toContain(hidden)
    expect(all(table(doc, 'employment')?.rows)).toContain('سائق')
  })

  it('optional switches add exactly their columns', () => {
    const doc = buildFamilyReport(base({ employment: [] }), opts([...DEFAULT_SECTIONS, 'phones', 'notes', 'income']))
    expect(table(doc, 'members')?.columns.map((c) => c.label)).toEqual(expect.arrayContaining(['الهاتف', 'ملاحظات']))
    expect(table(doc, 'employment')?.columns.map((c) => c.label)).toContain('الدخل الشهري')
    expect(all(doc)).toContain('ملاحظة الأسرة')
  })

  it('members: head first, then registration order; head label; ages from birth date', () => {
    const rows = table(buildFamilyReport(base(), opts()), 'members')!.rows
    expect(rows.map((r) => r.name)).toEqual(['رب الأسرة', 'الابن', 'المتوفى', 'غير مقيم'])
    expect(rows[0]).toMatchObject({ rel: 'رب الأسرة', age: 46 })
    expect(rows[1]).toMatchObject({ age: 6 })
    expect(rows[2]).toMatchObject({ age: null, life: 'متوفى' })
  })

  it('distributions state a denominator that includes unknowns', () => {
    const doc = buildFamilyReport(base(), opts())
    const ages = doc.sections.find((s) => s.id === 'ages') as { total: number; items: { label: string; count: number }[] }
    expect(ages.total).toBe(4)
    expect(ages.items.reduce((n, i) => n + i.count, 0)).toBe(4)
    expect(ages.items.find((i) => i.label === 'غير مسجل')?.count).toBe(2)
  })

  it('education/employment use the latest record per member and count members without one', () => {
    const doc = buildFamilyReport(base({
      education: [
        { member_id: 'm1', education_stage: 'kg', grade: null, class_section: null, school_name: 'قديم', institution_type: 'nursery', university_name: null, faculty: null, department: null, academic_year: null, needs_study_assistance: false, notes: null, created_at: '2025-01-01T00:00:00Z' },
        { member_id: 'm1', education_stage: 'primary', grade: '1', class_section: 'أ', school_name: 'جديد', institution_type: 'school', university_name: null, faculty: null, department: null, academic_year: '2026', needs_study_assistance: true, notes: null, created_at: '2026-01-01T00:00:00Z' },
      ],
      employment: [],
    }), opts())
    const edu = table(doc, 'education')!
    expect(edu.rows).toHaveLength(1)
    expect(edu.rows[0]).toMatchObject({ school: 'جديد', stage: 'ابتدائي', grade: '1 — أ', help: 'نعم' })
    expect(edu.totals).toEqual([{ label: 'أفراد بلا سجل تعليم', value: 3, type: 'number' }])
    expect(table(doc, 'employment')!.rows).toEqual([])
  })

  it('family income follows the app rule: latest record, living members living with the family, per currency', () => {
    const rec = (member_id: string, monthly_income: number | null, currency = 'EGP', created_at = '2026-02-01T00:00:00Z', other_income: number | null = null, is_employed = true) =>
      ({ member_id, is_employed, job_title: null, employer: null, monthly_income, currency, other_income, created_at })
    const doc = buildFamilyReport(base({ employment: [
      rec('m2', 1000, 'EGP', '2025-01-01T00:00:00Z'), rec('m2', 5000, 'EGP', '2026-03-01T00:00:00Z', 250),
      rec('m1', 100, 'USD'), rec('m3', 9999), rec('m4', 8888), rec('m2x', null),
    ] }), opts([...DEFAULT_SECTIONS, 'income']))
    const totals = table(doc, 'employment')!.totals!.filter((t) => t.type === 'money').map((t) => t.value)
    expect(totals).toEqual([{ amount: 5250, currency: 'EGP' }, { amount: 100, currency: 'USD' }].sort((a, b) => a.currency.localeCompare(b.currency)))
  })

  it('visits: newest first, no invented follow-up fields, period named in the metrics', () => {
    const visit = (visit_date: string, over = {}) => ({ id: visit_date, visited_by: 's1', visit_date, visit_type: 'home', persons_met: null, summary: 'ملخص', needs: 'احتياج', notes: null, created_at: `${visit_date}T00:00:00Z`, ...over })
    const doc = buildFamilyReport(base({ visits: [visit('2026-01-05'), visit('2026-03-09'), visit('2026-02-01', { visited_by: 'other' })] }), opts(DEFAULT_SECTIONS, { from: '2026-01-01', to: null }))
    const t = table(doc, 'visits')!
    expect(t.rows.map((r) => r.date)).toEqual(['2026-03-09', '2026-02-01', '2026-01-05'])
    expect(t.rows[1].by).toBe('خادم آخر')
    expect(t.columns.map((c) => c.label)).toEqual(['التاريخ', 'النوع', 'الخادم', 'من قابلهم', 'الملخص', 'الاحتياجات'])
    const metrics = doc.sections.find((s) => s.id === 'metrics') as { items: { label: string; value: unknown; basis: string }[] }
    expect(metrics.items.find((i) => i.label === 'آخر زيارة')).toMatchObject({ value: '2026-03-09', basis: 'ضمن الفترة المحددة' })
  })

  it('a family with no visits has a visible empty section and no last-visit date', () => {
    const doc = buildFamilyReport(base({ visits: [] }), opts())
    expect(table(doc, 'visits')!.emptyText).toBe('لا توجد زيارات مسجلة.')
    const metrics = doc.sections.find((s) => s.id === 'metrics') as { items: { label: string; value: unknown }[] }
    expect(metrics.items.find((i) => i.label === 'آخر زيارة')?.value).toBeNull()
  })

  it('assistance: totals per currency from monetary values only; quantities never summed; unknown beneficiaries not named', () => {
    const a = (id: string, over: Record<string, unknown>) => ({ id, member_id: null, assistance_type_id: 't1', assistance_date: '2026-02-01', monetary_value: null, currency: 'EGP',
      quantity: null, description: null, delivered_by: 's1', source: null, notes: null, created_at: `2026-02-01T0${id}:00:00Z`, ...over }) as NonNullable<FamilyData['assistance']>[number]
    const doc = buildFamilyReport(base({
      assistance: [a('1', { monetary_value: 100, quantity: 5 }), a('2', { monetary_value: 50.5, member_id: 'm1', quantity: 3 }), a('3', { monetary_value: 20, currency: 'USD', member_id: 'someone-else' }), a('4', { quantity: 7 })],
      items: [{ assistance_record_id: '1', item_name: 'أرز', quantity: 2, unit: 'كيلو' }],
      assistanceTypes: new Map([['t1', 'نقدية']]),
    }), opts())
    const t = table(doc, 'assistance')!
    expect(t.totals!.map((x) => x.value)).toEqual([{ amount: 150.5, currency: 'EGP' }, { amount: 20, currency: 'USD' }])
    expect(t.rows.find((r) => r.items)?.items).toBe('أرز × 2 كيلو')
    expect(t.rows.map((r) => r.who)).toEqual(expect.arrayContaining(['الأسرة كلها', 'الابن', 'غير محدد']))
    expect(t.totals).toHaveLength(2)
  })

  it('clothing: latest measurement per member and size, with unit', () => {
    const m = (member_id: string, def: string, value: string | null, recorded_at: string, value_numeric: number | null = null) =>
      ({ member_id, measurement_definition_id: def, value_text: value, value_numeric, recorded_at, created_at: recorded_at })
    const t = table(buildFamilyReport(base({
      definitions: [{ id: 'd1', name: 'الحذاء', unit: null }, { id: 'd2', name: 'الطول', unit: 'سم' }],
      measurements: [m('m1', 'd1', '30', '2025-01-01T00:00:00Z'), m('m1', 'd1', '31', '2026-01-01T00:00:00Z'), m('m1', 'd2', null, '2026-01-01T00:00:00Z', 120), m('m1', 'dx', 'S', '2026-01-01T00:00:00Z')],
    }), opts()), 'clothing')!
    expect(t.rows.map((r) => [r.size, r.value])).toEqual([['الحذاء', '31'], ['الطول', '120 سم'], ['مقاس غير معروف', 'S']])
  })

  it('a family with no members still yields an honest document', () => {
    const doc = buildFamilyReport(base({ members: [], education: [], employment: [], visits: [], assistance: [], items: [], measurements: [], definitions: [], assistanceTypes: new Map() }), opts())
    expect(table(doc, 'members')!.rows).toEqual([])
    expect(doc.sections.some((s) => s.kind === 'distribution')).toBe(false)
    expect(doc.empty).toBe(false)
  })

  it('handles long mixed Arabic/Latin text without altering it', () => {
    const long = 'شارع طويل Block 12 '.repeat(200).trim()
    const d = buildFamilyReport(base({ family: { ...family, address: long } }), opts()).sections[0] as { items: { label: string; value: unknown }[] }
    expect(d.items.find((i) => i.label === 'العنوان')?.value).toBe(long)
  })

  it('explains how to read the data, only for the sections shown', () => {
    const json = all(buildFamilyReport(base(), opts(['members'])))
    expect(json).toContain('غير مسجل')
    expect(json).not.toContain('أحدث قياس')
    expect(all(buildFamilyReport(base(), opts()))).toContain('أحدث قياس')
  })

  it('never contains a national ID', () => {
    const doc = buildFamilyReport(base({ members: [{ ...members[0], national_id: NID } as never] }), opts([...DEFAULT_SECTIONS, 'phones', 'notes', 'income']))
    expect(all(doc)).not.toContain(NID)
  })
})

// ---- طبقة البيانات
function fakeSource(tables: Partial<Record<ReportTable, Record<string, unknown>[]>>) {
  const requests: { table: string; columns: readonly string[]; where: unknown }[] = []
  const source: RowSource = {
    async page({ table, columns, where }, from, to) {
      requests.push({ table, columns, where })
      const rows = (tables[table] ?? []).filter((r) => where.every((c) => {
        const v = r[c.column] as string | null | undefined
        switch (c.op) {
          case 'eq': return v === c.value
          case 'in': return c.value.includes(v as string)
          case 'isNull': return v == null
          case 'gte': return v != null && v >= c.value
          case 'lte': return v != null && v <= c.value
          case 'lt': return v != null && v < c.value
        }
      }))
      return { rows: rows.slice(from, to + 1), count: rows.length }
    },
  }
  return { source, requests }
}
const user = (role: Role): ReportUser => ({ id: 's1', fullName: 'مستخدم', role })
const registry = createRegistry([familyReport])
const DB = {
  families: [{ ...family }, { ...family, id: 'f2', display_name: 'أسرة أخرى' }],
  family_members: members.map((m) => ({ ...m, family_id: 'f1', national_id: NID })),
  family_assignments: [{ id: 'a1', family_id: 'f1', servant_id: 's1', unassigned_at: null }, { id: 'a0', family_id: 'f1', servant_id: 'old', unassigned_at: '2026-01-01' }],
  profiles: [{ id: 's1', full_name: 'الخادم' }, { id: 'old', full_name: 'خادم سابق' }],
  visits: [{ id: 'v1', family_id: 'f1', visited_by: 's1', visit_date: '2026-02-01', visit_type: 'home', persons_met: null, summary: 'x', needs: null, notes: null, created_at: '2026-02-01T00:00:00Z' },
    { id: 'v2', family_id: 'f1', visited_by: 's1', visit_date: '2026-06-01', visit_type: 'home', persons_met: null, summary: 'y', needs: null, notes: null, created_at: '2026-06-01T00:00:00Z' }],
}
const run = (filters: Record<string, unknown>, tables = DB, role: Role = 'admin'): Promise<ReportDocument> => {
  const { source, requests } = fakeSource(tables as never)
  lastRequests = requests
  return runReport(registry, { reportId: 'family-comprehensive', filters, user: user(role), source, now })
}
let lastRequests: { table: string; columns: readonly string[]; where: unknown }[] = []

describe('family report data layer', () => {
  it('requires a family and rejects invalid filters before any query', async () => {
    await expect(run({})).rejects.toMatchObject({ code: 'invalid-filters' })
    await expect(run({ family: 'f1', period: { from: '2026-05-01', to: '2026-04-01' } })).rejects.toMatchObject({ code: 'invalid-filters' })
    expect(lastRequests).toHaveLength(0)
  })

  it('a family the database does not return is "not found" — nothing else is queried', async () => {
    await expect(run({ family: 'hidden' })).rejects.toMatchObject({ code: 'not-found' })
    expect(lastRequests.map((r) => r.table)).toEqual(['families'])
  })

  it('never requests national IDs or unlisted columns, and names the family in the applied filters', async () => {
    const doc = await run({ family: 'f1' })
    const columns = lastRequests.flatMap((r) => r.columns)
    expect(columns).not.toContain('national_id')
    expect(columns).not.toContain('*')
    expect(JSON.stringify(doc)).not.toContain(NID)
    expect(doc.filters).toEqual(expect.arrayContaining([{ label: 'الأسرة', value: 'أسرة اختبار (F-1)' }]))
    expect(doc.title).toBe('تقرير الأسرة الشامل')
  })

  it('every dependent query is scoped to the chosen family or its members', async () => {
    await run({ family: 'f1' })
    for (const r of lastRequests.filter((x) => ['family_members', 'visits', 'assistance_records', 'family_assignments'].includes(x.table)))
      expect(JSON.stringify(r.where)).toContain('"family_id","op":"eq","value":"f1"')
    for (const r of lastRequests.filter((x) => ['education_records', 'employment_records', 'clothing_measurements'].includes(x.table)))
      expect(JSON.stringify(r.where)).toContain('"member_id","op":"in"')
  })

  it('deselected sections are not fetched at all', async () => {
    await run({ family: 'f1', sections: ['members'] })
    expect(lastRequests.map((r) => r.table).sort()).toEqual(['families', 'family_assignments', 'family_members', 'profiles'])
  })

  it('applies the period in the database query, not after downloading', async () => {
    const doc = await run({ family: 'f1', sections: ['visits'], period: { from: '2026-05-01', to: '2026-12-31' } })
    expect(table(doc, 'visits')!.rows).toHaveLength(1)
    const q = lastRequests.find((r) => r.table === 'visits')!
    expect(JSON.stringify(q.where)).toContain('"op":"gte","value":"2026-05-01"')
  })

  it('only current assignments name the responsible servant', async () => {
    const doc = await run({ family: 'f1', sections: [] })
    expect(JSON.stringify(doc)).toContain('الخادم')
    expect(JSON.stringify(doc)).not.toContain('خادم سابق')
  })

  it('provider errors surface instead of an empty report', async () => {
    const source: RowSource = { page: async () => { throw { code: '42501' } } }
    await expect(runReport(registry, { reportId: 'family-comprehensive', filters: { family: 'f1' }, user: user('admin'), source }))
      .rejects.toBeInstanceOf(ReportError)
  })
})
