import { Printer } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { FilterBar, FilterInput, FilterSelect, LINK, LinkButton, Ready } from '../../components/ui/page'
import { downloadCsv } from '../../lib/csv'
import { useTable } from '../../lib/data'
import { byId, latestMeasurements, measurementValue } from '../../lib/domain'
import { ageFrom, formatDate, latinDigits, matches, num, today, unique } from '../../lib/format'
import type { Member } from '../../types/db'
import { GENDER, label, toOptions } from '../../types/labels'
import { applicable } from './definitions'
import { MeasurementForm } from './Measurements'

export function ClothingReport() {
  const members = useTable('family_members', { life_status: 'living' })
  const families = useTable('families')
  const definitions = useTable('measurement_definitions')
  const measurements = useTable('clothing_measurements')
  const [f, setF] = useState({ q: '', gender: '', area: '', min: '', max: '', status: 'active', since: '' })
  const set = (key: keyof typeof f) => (value: string) => setF({ ...f, [key]: value })
  const [adding, setAdding] = useState<Member>()

  return (
    <Ready queries={[members, families, definitions, measurements]}>
      {() => {
        const familyMap = byId(families.data)
        const latest = latestMeasurements(measurements.data!.filter((m) => !f.since || m.recorded_at >= f.since))
        const defs = definitions.data!.filter((d) => d.is_active).sort((a, b) => a.created_at.localeCompare(b.created_at))
        const min = f.min ? Number(latinDigits(f.min)) : null
        const max = f.max ? Number(latinDigits(f.max)) : null
        const rows = members.data!.filter((m) => {
          const family = familyMap.get(m.family_id)
          const age = ageFrom(m.birth_date)
          return family && matches(f.q, m.full_name, family.display_name, family.family_code)
            && (!f.status || family.is_active) && (!f.area || family.area === f.area) && (!f.gender || m.gender === f.gender)
            && (min === null || (age !== null && age >= min)) && (max === null || (age !== null && age <= max))
        }).sort((a, b) => familyMap.get(a.family_id)!.display_name.localeCompare(familyMap.get(b.family_id)!.display_name, 'ar'))
        const value = (m: Member, d: string) => measurementValue(latest.get(`${m.id}|${d}`))

        const summaries = defs.map((d) => {
          const counts = new Map<string, number>()
          let missing = 0
          for (const m of rows.filter((r) => applicable(d, r))) {
            const v = value(m, d.id).trim()
            if (v) counts.set(v, (counts.get(v) ?? 0) + 1)
            else missing++
          }
          return { d, missing, total: [...counts.values()].reduce((a, b) => a + b, 0), counts: [...counts].sort(([a], [b]) => a.localeCompare(b, 'ar', { numeric: true })) }
        })

        const columns: Column<Member>[] = [
          { header: 'الأسرة', cell: (m) => <Link className={LINK} to={`/families/${m.family_id}`}>{familyMap.get(m.family_id)!.display_name}</Link> },
          { header: 'الفرد', cell: (m) => <Link className={LINK} to={`/members/${m.id}`}>{m.full_name}</Link> },
          { header: 'السن', cell: (m) => { const a = ageFrom(m.birth_date); return a === null ? '—' : num(a) } },
          { header: 'الجنس', cell: (m) => label(GENDER, m.gender) },
          ...defs.map((d) => ({ header: d.name, cell: (m: Member) => value(m, d.id) || '—' })),
          { header: 'الإجراءات', cell: (m) => <span className="no-print"><LinkButton onClick={() => setAdding(m)}>تسجيل</LinkButton></span> },
        ]
        const exportDetails = () => downloadCsv(`clothing-${today()}`,
          ['كود الأسرة', 'الأسرة', 'المنطقة', 'الفرد', 'السن', 'الجنس', ...defs.map((d) => d.name)],
          rows.map((m) => { const fam = familyMap.get(m.family_id)!; return [fam.family_code, fam.display_name, fam.area, m.full_name, ageFrom(m.birth_date), label(GENDER, m.gender), ...defs.map((d) => value(m, d.id))] }))
        const exportTotals = () => downloadCsv(`clothing-totals-${today()}`, ['نوع المقاس', 'المقاس', 'العدد'],
          summaries.flatMap((s) => [...s.counts.map(([v, n]) => [s.d.name, v, n]), [s.d.name, 'غير مسجل', s.missing]]))

        return (
          <div className="grid gap-4">
            <FilterBar>
              <FilterInput label="بحث بالأسرة أو الفرد" value={f.q} onChange={set('q')} />
              <FilterSelect label="المنطقة" value={f.area} onChange={set('area')} options={unique(families.data!.map((x) => x.area)).map((a) => ({ value: a, label: a }))} />
              <FilterSelect label="الجنس" value={f.gender} onChange={set('gender')} options={toOptions(GENDER)} />
              <FilterSelect label="الأسر" value={f.status} onChange={set('status')} all="كل الأسر" options={[{ value: 'active', label: 'النشطة فقط' }]} />
              <FilterInput label="السن من" type="text" value={f.min} onChange={set('min')} />
              <FilterInput label="السن إلى" type="text" value={f.max} onChange={set('max')} />
              <FilterInput label="احتساب المقاسات المسجلة منذ" type="date" value={f.since} onChange={set('since')} />
            </FilterBar>
            <div className="no-print flex flex-wrap gap-2">
              <Button variant="secondary" onClick={exportTotals}>CSV الإجماليات</Button>
              <Button variant="secondary" onClick={exportDetails}>CSV التفاصيل</Button>
              <Button variant="secondary" onClick={() => window.print()}><Printer className="size-4" />طباعة</Button>
            </div>
            <p className="hidden text-sm print:block">
              تاريخ التقرير: {formatDate(today())} — المنطقة: {f.area || 'الكل'} — الجنس: {f.gender ? label(GENDER, f.gender) : 'الكل'} — السن: {f.min || '…'} إلى {f.max || '…'}
              {f.status ? ' — الأسر النشطة' : ''}{f.since ? ` — مقاسات منذ ${formatDate(f.since)}` : ''}{f.q ? ` — بحث: ${f.q}` : ''}
            </p>
            <p className="font-bold">عدد الأفراد في التقرير: {num(rows.length)}</p>
            <div className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {summaries.map((s) => (
                <section key={s.d.id} className="break-inside-avoid rounded-xl border border-slate-200 bg-white p-4">
                  <h2 className="font-bold">{s.d.name}</h2>
                  <table className="mt-2 w-full text-sm">
                    <thead><tr className="text-slate-500"><th className="text-start font-semibold">المقاس</th><th className="text-end font-semibold">العدد</th></tr></thead>
                    <tbody>
                      {s.counts.map(([v, n]) => <tr key={v} className="border-t border-slate-100"><td><bdi>{v}</bdi></td><td className="text-end font-bold">{num(n)}</td></tr>)}
                      <tr className="border-t-2 border-slate-200 font-bold"><td>إجمالي المسجل</td><td className="text-end">{num(s.total)}</td></tr>
                      <tr className="text-amber-700"><td>غير مسجل</td><td className="text-end">{num(s.missing)}</td></tr>
                    </tbody>
                  </table>
                </section>
              ))}
            </div>
            <DataTable key={JSON.stringify(f)} rows={rows} columns={columns} rowKey={(m) => m.id} empty="لا يوجد أفراد مطابقون" />
            {adding && <MeasurementForm member={adding} onClose={() => setAdding(undefined)} />}
          </div>
        )
      }}
    </Ready>
  )
}
