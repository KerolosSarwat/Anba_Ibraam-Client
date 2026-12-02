import { ArrowRight } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { Badge, Details, LINK, PageHeader } from '../../../components/ui/page'
import { EmptyState, ErrorState, Loading } from '../../../components/ui/states'
import { formatDate } from '../../../lib/format'
import { useCurrentUser } from '../../auth/context'
import { ReportError } from '../core/errors'
import { CATEGORIES, type ReportDefinition, type ReportRegistry } from '../core/registry'
import { reportRegistry } from '../reports'
import { FilterForm } from './FilterForm'
import { useReportRunner } from './useReportRunner'

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-4">
      <PageHeader title={title}><Link to="/reports" className={LINK}><ArrowRight className="size-4" aria-hidden />مركز التقارير</Link></PageHeader>
      {children}
    </div>
  )
}

function Runner({ registry, definition }: { registry: ReportRegistry; definition: ReportDefinition }) {
  const user = useCurrentUser()
  const { state, run, clear } = useReportRunner(registry, definition.id, user)
  const Layout = definition.layout

  return (
    <Shell title={definition.titleAr}>
      <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
        <Badge tone="brand">{CATEGORIES[definition.category]}</Badge>
        <span>{definition.description}</span>
      </div>
      <FilterForm definitions={definition.filters} busy={state.status === 'running'} onSubmit={(filters) => void run(filters)} onReset={clear} />
      {state.status === 'running' && <Loading />}
      {state.status === 'error' && <ErrorState message={state.error.message} />}
      {state.status === 'done' && (state.document.empty
        ? <EmptyState title={definition.emptyMessage} hint="جرّب تغيير الفلاتر." />
        : Layout
          ? <Layout document={state.document} />
          : <ErrorState message="لا يوجد قالب عرض لهذا التقرير." />)}
      {state.status === 'done' && state.document.filters.length > 0 && (
        <Details items={state.document.filters.map((f) => [f.label, f.value])} />
      )}
      {state.status === 'done' && <p className="text-xs text-slate-500">أُنشئ بتاريخ {formatDate(state.document.generatedAt.slice(0, 10))} بواسطة {state.document.generatedBy}</p>}
    </Shell>
  )
}

export function ReportPage({ registry = reportRegistry }: { registry?: ReportRegistry }) {
  const { id = '' } = useParams()
  const { role } = useCurrentUser()
  let definition: ReportDefinition
  try {
    definition = registry.get(id, role)
  } catch (error) {
    const message = error instanceof ReportError ? error.message : 'تعذر فتح التقرير.'
    return <Shell title="التقرير"><ErrorState message={message} /></Shell>
  }
  // مفتاح بمعرف التقرير: لا تنتقل فلاتر تقرير ونتائجه إلى تقرير آخر
  return <Runner key={definition.id} registry={registry} definition={definition} />
}
