import { Download, Printer } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { DataTable } from '../../components/ui/DataTable'
import { FilterBar, FilterInput, FilterSelect, LINK, PageHeader, Ready, Tabs } from '../../components/ui/page'
import { downloadCsv } from '../../lib/csv'
import { useTable } from '../../lib/data'
import { formatDate, num, today, unique } from '../../lib/format'
import { GENDER, toOptions, type Option } from '../../types/labels'
import { REPORTS, type FilterKey, type ReportFilters } from './reports'

const EMPTY: ReportFilters = { q: '', area: '', servant: '', type: '', gender: '', from: '', to: '' }
const LABELS: Record<FilterKey, string> = { q: 'بحث', area: 'المنطقة', servant: 'الخادم', type: 'نوع المساعدة', gender: 'الجنس', from: 'من تاريخ', to: 'إلى تاريخ' }

export function ReportsPage() {
  const q = {
    families: useTable('families'), members: useTable('family_members'), education: useTable('education_records'),
    visits: useTable('visits'), assistance: useTable('assistance_records'), types: useTable('assistance_types'),
    assignments: useTable('family_assignments'), profiles: useTable('profiles'),
  }
  const [params] = useSearchParams()
  const requested = params.get('r') ?? ''
  const [key, setKey] = useState(Object.hasOwn(REPORTS, requested) ? requested : 'families')
  const [f, setF] = useState(EMPTY)
  const report = REPORTS[key]

  return (
    <div className="grid gap-4">
      <PageHeader title="التقارير"><Link to="/clothing" className={LINK}>تقرير ملابس العيد</Link></PageHeader>
      <Tabs active={key} onChange={(k) => { setKey(k); setF(EMPTY) }} tabs={Object.entries(REPORTS).map(([value, r]) => ({ value, label: r.title }))} />
      <Ready queries={Object.values(q)}>
        {() => {
          const data = {
            families: q.families.data!, members: q.members.data!, education: q.education.data!, visits: q.visits.data!,
            assistance: q.assistance.data!, types: q.types.data!, assignments: q.assignments.data!, profiles: q.profiles.data!,
          }
          const options: Partial<Record<FilterKey, Option[]>> = {
            area: unique(data.families.map((x) => x.area)).map((a) => ({ value: a, label: a })),
            servant: data.profiles.map((p) => ({ value: p.id, label: p.full_name })),
            type: data.types.map((t) => ({ value: t.id, label: t.name })),
            gender: toOptions(GENDER),
          }
          const rows = report.build(data, f).map((cells, id) => ({ id, cells }))
          const applied = report.filters.filter((k) => f[k])
            .map((k) => `${LABELS[k]}: ${options[k]?.find((o) => o.value === f[k])?.label ?? (k === 'from' || k === 'to' ? formatDate(f[k]) : f[k])}`)
          return (
            <div className="grid gap-3">
              <FilterBar>
                {report.filters.map((k) => options[k]
                  ? <FilterSelect key={k} label={LABELS[k]} value={f[k]} onChange={(v) => setF({ ...f, [k]: v })} options={options[k]} />
                  : <FilterInput key={k} label={LABELS[k]} type={k === 'q' ? 'search' : 'date'} value={f[k]} onChange={(v) => setF({ ...f, [k]: v })} />)}
              </FilterBar>
              <div className="no-print flex gap-2">
                <Button variant="secondary" disabled={!rows.length} onClick={() => downloadCsv(`${key}-${today()}`, report.headers, rows.map((r) => r.cells))}><Download className="size-4" />تصدير CSV</Button>
                <Button variant="secondary" onClick={() => window.print()}><Printer className="size-4" />طباعة</Button>
              </div>
              <div className="hidden print:block">
                <h2 className="text-lg font-bold">خدمة الأنبا أبرام لأخوة الرب — {report.title}</h2>
                <p className="text-sm">تاريخ التقرير: {formatDate(today())} — العدد: {num(rows.length)}{applied.length ? ` — ${applied.join(' — ')}` : ''}</p>
              </div>
              <DataTable key={key + JSON.stringify(f)} rows={rows} rowKey={(r) => String(r.id)} empty="لا توجد بيانات مطابقة"
                columns={report.headers.map((header, i) => ({ header, cell: (r: (typeof rows)[number]) => (typeof r.cells[i] === 'number' ? num(r.cells[i]) : (r.cells[i] || '—')) }))} />
            </div>
          )
        }}
      </Ready>
    </div>
  )
}
