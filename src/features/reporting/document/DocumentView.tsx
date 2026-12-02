import type { ReactNode } from 'react'
import { formatCell, formatGenerated, formatPercent } from '../core/format'
import type {
  DetailsSection, DistributionSection, MetricsSection, NotesSection, ReportDocument, ReportSection, TableSection,
} from '../core/model'
import './document.css'
import { pageStyle, SERVICE_NAME } from './pageStyle'

const Title = ({ children }: { children: ReactNode }) => <h2 className="mb-2 text-base font-bold text-brand-900">{children}</h2>

function Details({ s }: { s: DetailsSection }) {
  return (
    <section className="keep grid gap-1">
      <Title>{s.title}</Title>
      <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
        {s.items.map((i) => (
          <div key={i.label} className="min-w-0">
            <dt className="text-xs text-slate-500">{i.label}</dt>
            <dd className="whitespace-pre-wrap break-words font-semibold">{formatCell(i.value, i.type)}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function Table({ s }: { s: TableSection }) {
  return (
    <section className="grid gap-1">
      <Title>{s.title}</Title>
      {s.rows.length === 0 ? (
        <p className="rounded border border-dashed border-slate-300 p-3 text-center text-sm text-slate-500">{s.emptyText}</p>
      ) : (
        <div className="table-scroll">
          <table className="text-sm">
            <thead className="bg-brand-50 text-brand-900">
              <tr>{s.columns.map((c) => <th key={c.key} className="px-2 py-2 text-start font-bold">{c.label}</th>)}</tr>
            </thead>
            <tbody>
              {s.rows.map((row, i) => (
                <tr key={i} className="border-t border-slate-200">
                  {s.columns.map((c) => <td key={c.key} className="max-w-72 min-w-20 break-words px-2 py-1.5 align-top">{formatCell(row[c.key] ?? null, c.type)}</td>)}
                </tr>
              ))}
            </tbody>
            {s.totals && s.totals.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-slate-400 font-bold">
                  <td className="px-2 py-2" colSpan={s.columns.length}>
                    {s.totals.map((t) => `${t.label}: ${formatCell(t.value, t.type)}`).join(' — ')}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
    </section>
  )
}

function Metrics({ s }: { s: MetricsSection }) {
  return (
    <section className="keep grid gap-1">
      <Title>{s.title}</Title>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {s.items.map((i) => (
          <div key={i.label} className="rounded-lg border border-slate-200 p-3">
            <p className="text-xs text-slate-500">{i.label}</p>
            <p className="text-xl font-bold">{formatCell(i.value, i.type)}</p>
            <p className="text-xs text-slate-500">{i.basis}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

function Distribution({ s }: { s: DistributionSection }) {
  return (
    <section className="keep grid gap-1">
      <Title>{s.title}</Title>
      <p className="text-xs text-slate-500">{s.basis}</p>
      <ul className="grid gap-1.5">
        {s.items.map((i) => (
          <li key={i.label} className="grid grid-cols-[minmax(6rem,1fr)_2fr_auto] items-center gap-2 text-sm">
            <span className="break-words">{i.label}</span>
            <span className="h-2.5 overflow-hidden rounded bg-slate-100" aria-hidden>
              <span className="bar block h-full bg-brand-600" style={{ width: `${s.total > 0 ? Math.min(100, (i.count / s.total) * 100) : 0}%` }} />
            </span>
            <span className="whitespace-nowrap tabular-nums">{formatCell(i.count, 'number')} ({formatPercent(i.count, s.total)})</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Notes({ s }: { s: NotesSection }) {
  return (
    <section className="keep grid gap-1">
      <Title>{s.title}</Title>
      {s.paragraphs.map((p, i) => <p key={i} className="whitespace-pre-wrap break-words text-sm">{p}</p>)}
    </section>
  )
}

function Section({ s }: { s: ReportSection }) {
  switch (s.kind) {
    case 'details': return <Details s={s} />
    case 'table': return <Table s={s} />
    case 'metrics': return <Metrics s={s} />
    case 'distribution': return <Distribution s={s} />
    case 'notes': return <Notes s={s} />
  }
}

/** القالب الافتراضي: يستقبل المستند الجاهز فقط ولا يجلب بيانات */
export function DocumentView({ document: doc }: { document: ReportDocument }) {
  return (
    <article className={`report-doc report-${doc.orientation} grid gap-5`} dir="rtl" aria-label={doc.title}>
      <style>{pageStyle(doc)}</style>
      <header className="grid gap-2 border-b-2 border-brand-700 pb-3">
        <p className="text-sm font-bold text-brand-700">{SERVICE_NAME}</p>
        <h1 className="text-xl font-bold">{doc.title}</h1>
        {doc.subtitle && <p className="text-sm text-slate-600">{doc.subtitle}</p>}
        <p className="text-xs text-slate-500">تاريخ الإنشاء: {formatGenerated(doc.generatedAt)} — أنشأه: {doc.generatedBy}</p>
        <div className="keep text-sm">
          <span className="font-semibold">الفلاتر المطبقة: </span>
          {doc.filters.length === 0
            ? 'بدون فلاتر (كل البيانات المتاحة لحسابك)'
            : doc.filters.map((f) => `${f.label}: ${f.value}`).join(' — ')}
        </div>
      </header>
      {doc.sections.map((s) => <Section key={s.id} s={s} />)}
      <footer className="keep border-t border-slate-300 pt-2 text-xs text-slate-500">
        مستند يحتوي على بيانات أسر. يُحفظ ويُتداول لأغراض الخدمة فقط.
      </footer>
    </article>
  )
}
