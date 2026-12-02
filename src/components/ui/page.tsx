import type { ReactNode } from 'react'
import { errorMessage } from '../../lib/errors'
import type { Option } from '../../types/labels'
import { ErrorState, Loading } from './states'

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-bold">{title}</h1>
      <div className="no-print flex flex-wrap gap-2">{children}</div>
    </div>
  )
}

const CONTROL = 'min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm'

export const FilterBar = ({ children }: { children: ReactNode }) => (
  <div className="no-print grid gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-2 lg:grid-cols-4">{children}</div>
)

export function FilterInput({ label, value, onChange, type = 'search' }: { label: string; value: string; onChange: (v: string) => void; type?: string }) {
  return (
    <label className="grid gap-1 text-xs font-semibold text-slate-600">
      {label}
      <input type={type} className={CONTROL} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

export function FilterSelect({ label, value, onChange, options, all = 'الكل' }: { label: string; value: string; onChange: (v: string) => void; options: Option[]; all?: string | null }) {
  return (
    <label className="grid gap-1 text-xs font-semibold text-slate-600">
      {label}
      <select className={CONTROL} value={value} onChange={(e) => onChange(e.target.value)}>
        {all !== null && <option value="">{all}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  )
}

type Query = { isPending: boolean; isError: boolean; error: unknown; data?: unknown; refetch: () => unknown }
/** حالة تحميل/خطأ موحدة لعدة استعلامات */
export function Ready({ queries, children }: { queries: Query[]; children: () => ReactNode }) {
  // خطأ إعادة التحميل في الخلفية لا يخفي الصفحة ولا يغلق نموذجًا مفتوحًا
  const failed = queries.find((q) => q.isError && q.data === undefined)
  if (failed) return <ErrorState message={errorMessage(failed.error)} onRetry={() => queries.forEach((q) => void q.refetch())} />
  if (queries.some((q) => q.isPending && q.data === undefined)) return <Loading />
  return <>{children()}</>
}

export function Tabs({ tabs, active, onChange }: { tabs: Option[]; active: string; onChange: (v: string) => void }) {
  return (
    <div role="tablist" className="no-print flex gap-1 overflow-x-auto border-b border-slate-200">
      {tabs.map((t) => (
        <button key={t.value} type="button" role="tab" aria-selected={active === t.value} onClick={() => onChange(t.value)}
          className={`min-h-11 whitespace-nowrap border-b-2 px-3 text-sm font-semibold ${active === t.value ? 'border-brand-700 text-brand-700' : 'border-transparent text-slate-500'}`}>
          {t.label}
        </button>
      ))}
    </div>
  )
}

export function Details({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 rounded-xl border border-slate-200 bg-white p-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
      {items.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-xs text-slate-500">{k}</dt>
          <dd className="whitespace-pre-wrap break-words font-semibold">{v === null || v === undefined || v === '' ? '—' : v}</dd>
        </div>
      ))}
    </dl>
  )
}

const TONES = { green: 'bg-emerald-100 text-emerald-800', gray: 'bg-slate-100 text-slate-600', amber: 'bg-amber-100 text-amber-800', brand: 'bg-brand-100 text-brand-900' }
export const Badge = ({ tone = 'gray', children }: { tone?: keyof typeof TONES; children: ReactNode }) => (
  <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${TONES[tone]}`}>{children}</span>
)

export const RowActions = ({ children }: { children: ReactNode }) => <div className="no-print flex flex-wrap gap-1">{children}</div>
export const LINK = 'inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-bold text-brand-700 hover:bg-brand-50'
export function LinkButton({ onClick, children, danger }: { onClick: () => void; children: ReactNode; danger?: boolean }) {
  return <button type="button" onClick={onClick} className={`${LINK} ${danger ? 'text-red-700' : ''}`}>{children}</button>
}
