import { useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { FilterInput, FilterSelect } from '../../../components/ui/page'
import { ErrorState } from '../../../components/ui/states'
import { errorMessage } from '../../../lib/errors'
import { defaultFilters, parseFilters, type FilterDefinition, type FilterValues } from '../core/filters'
import { ReportError } from '../core/errors'
import { useOptions } from './useOptions'

type Draft = Record<string, unknown>
type Props = { definitions: FilterDefinition[]; busy: boolean; onSubmit: (raw: FilterValues) => void; onReset: () => void }

const asRange = (v: unknown, a: string, b: string) => {
  const r = (typeof v === 'object' && v !== null ? v : {}) as Record<string, string | number | null>
  return [String(r[a] ?? ''), String(r[b] ?? '')] as const
}

function SourceSelect({ definition, value, onChange, error }: {
  definition: Extract<FilterDefinition, { type: 'select' }>; value: string; onChange: (v: string) => void; error?: string
}) {
  const source = !Array.isArray(definition.options) ? definition.options.source : null
  const loaded = useOptions(source ?? 'visitTypes')
  if (source && loaded.isError)
    return <ErrorState message={`تعذر تحميل خيارات «${definition.label}». ${errorMessage(loaded.error)}`} onRetry={() => void loaded.refetch()} />
  const options = Array.isArray(definition.options) ? definition.options : (loaded.data ?? [])
  return (
    <div className="grid gap-1">
      <FilterSelect label={definition.label + (definition.required ? ' *' : '')} value={value} onChange={onChange} options={options}
        all={definition.required ? 'اختر' : source && loaded.isPending ? 'جارٍ التحميل…' : 'الكل'} />
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    </div>
  )
}

/** نموذج فلاتر مولَّد من تعريف التقرير. التحقق في parseFilters نفسه الذي يستخدمه التشغيل. */
export function FilterForm({ definitions, busy, onSubmit, onReset }: Props) {
  const [draft, setDraft] = useState<Draft>(() => defaultFilters(definitions))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const set = (id: string, value: unknown) => setDraft((d) => ({ ...d, [id]: value }))
  const setPart = (id: string, part: string, value: string) =>
    setDraft((d) => ({ ...d, [id]: { ...(d[id] as object), [part]: value } }))

  function submit() {
    try {
      const parsed = parseFilters(definitions, draft)
      setErrors({})
      onSubmit(parsed)
    } catch (error) {
      if (error instanceof ReportError && error.fields) setErrors(error.fields)
      else throw error
    }
  }

  return (
    <form className="no-print grid gap-3 rounded-xl border border-slate-200 bg-white p-3" onSubmit={(e) => { e.preventDefault(); submit() }}>
      {definitions.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {definitions.map((d) => {
            const error = errors[d.id]
            const message = error && <p role="alert" className="text-xs text-red-700">{error}</p>
            switch (d.type) {
              case 'dateRange': {
                const [from, to] = asRange(draft[d.id], 'from', 'to')
                return (
                  <div key={d.id} className="grid gap-1 sm:col-span-2">
                    <div className="grid grid-cols-2 gap-3">
                      <FilterInput label={`${d.label} — من`} type="date" value={from} onChange={(v) => setPart(d.id, 'from', v)} />
                      <FilterInput label={`${d.label} — إلى`} type="date" value={to} onChange={(v) => setPart(d.id, 'to', v)} />
                    </div>
                    {message}
                  </div>
                )
              }
              case 'numberRange': {
                const [min, max] = asRange(draft[d.id], 'min', 'max')
                return (
                  <div key={d.id} className="grid gap-1 sm:col-span-2">
                    <div className="grid grid-cols-2 gap-3">
                      <FilterInput label={`${d.label} — من`} type="text" value={min} onChange={(v) => setPart(d.id, 'min', v)} />
                      <FilterInput label={`${d.label} — إلى`} type="text" value={max} onChange={(v) => setPart(d.id, 'max', v)} />
                    </div>
                    {message}
                  </div>
                )
              }
              case 'sections': {
                const chosen = Array.isArray(draft[d.id]) ? (draft[d.id] as string[]) : []
                return (
                  <fieldset key={d.id} className="grid gap-1 sm:col-span-2">
                    <legend className="mb-1 text-xs font-semibold text-slate-600">{d.label}</legend>
                    {d.options.map((o) => (
                      <label key={o.value} className="flex min-h-11 items-center gap-2 text-sm">
                        <input type="checkbox" className="size-4" checked={chosen.includes(o.value)}
                          onChange={(e) => set(d.id, e.target.checked ? [...chosen, o.value] : chosen.filter((v) => v !== o.value))} />
                        {o.label}
                      </label>
                    ))}
                    {message}
                  </fieldset>
                )
              }
              case 'select':
                return <SourceSelect key={d.id} definition={d} value={String(draft[d.id] ?? '')} onChange={(v) => set(d.id, v)} error={error} />
              default:
                return (
                  <div key={d.id} className="grid gap-1">
                    <FilterInput label={d.label + (d.required ? ' *' : '')} value={String(draft[d.id] ?? '')} onChange={(v) => set(d.id, v)} />
                    {message}
                  </div>
                )
            }
          })}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={busy}>إنشاء التقرير</Button>
        <Button variant="secondary" disabled={busy} onClick={() => { setDraft(defaultFilters(definitions)); setErrors({}); onReset() }}>إعادة ضبط</Button>
      </div>
    </form>
  )
}
