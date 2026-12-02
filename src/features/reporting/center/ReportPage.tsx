import { ArrowRight, FileSpreadsheet, Printer } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { errorMessage } from '../../../lib/errors'
import { Badge, LINK, PageHeader } from '../../../components/ui/page'
import { EmptyState, ErrorState, Loading } from '../../../components/ui/states'
import { useCurrentUser } from '../../auth/context'
import { DocumentView } from '../document/DocumentView'
import { exporters as defaultExporters } from '../export'
import { ReportError } from '../core/errors'
import { exportReport, FORMAT_LABELS, type ExportFormat, type Exporters } from '../core/renderer'
import type { ReportDocument } from '../core/model'
import { CATEGORIES, type ReportDefinition, type ReportRegistry } from '../core/registry'
import { reportRegistry } from '../reports'
import { FilterForm } from './FilterForm'
import { useReportRunner } from './useReportRunner'

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-4">
      {/* عنوان الصفحة لا يُطبع: عنوان المستند نفسه هو المطبوع */}
      <div className="no-print"><PageHeader title={title}><Link to="/reports" className={LINK}><ArrowRight className="size-4" aria-hidden />مركز التقارير</Link></PageHeader></div>
      {children}
    </div>
  )
}

function Runner({ registry, definition, exporters }: { registry: ReportRegistry; definition: ReportDefinition; exporters: Exporters }) {
  const user = useCurrentUser()
  const { state, run, clear } = useReportRunner(registry, definition.id, user)
  const Layout = definition.layout ?? DocumentView
  const [exportError, setExportError] = useState<string | null>(null)
  const available = definition.formats.filter((f) => exporters[f])
  const doExport = async (format: ExportFormat, document: ReportDocument) => {
    setExportError(null)
    try { await exportReport(exporters, definition.formats, format, document) } catch (e) { setExportError(e instanceof ReportError ? e.message : errorMessage(e)) }
  }

  return (
    <Shell title={definition.titleAr}>
      <div className="no-print flex flex-wrap items-center gap-2 text-sm text-slate-600">
        <Badge tone="brand">{CATEGORIES[definition.category]}</Badge>
        <span>{definition.description}</span>
      </div>
      <FilterForm definitions={definition.filters} busy={state.status === 'running'} onSubmit={(filters) => void run(filters)} onReset={clear} />
      {state.status === 'running' && <Loading />}
      {state.status === 'error' && <ErrorState message={state.error.message} />}
      {state.status === 'done' && state.document.empty && (
        <>
          <EmptyState title={definition.emptyMessage} hint="جرّب تغيير الفلاتر." />
          {state.document.filters.length > 0 && (
            <p className="text-xs text-slate-500">الفلاتر المطبقة: {state.document.filters.map((f) => `${f.label}: ${f.value}`).join(' — ')}</p>
          )}
        </>
      )}
      {state.status === 'done' && !state.document.empty && (
        <>
          <div className="no-print flex flex-wrap items-center gap-2">
            {available.map((f) => (
              <Button key={f} variant="secondary" onClick={() => void doExport(f, state.document)}>{f === 'excel' ? <FileSpreadsheet className="size-4" aria-hidden /> : <Printer className="size-4" aria-hidden />}{f === 'pdf' ? 'حفظ PDF' : FORMAT_LABELS[f]}</Button>
            ))}
            {available.includes('pdf') && <span className="text-xs text-slate-500">لحفظ PDF اختر «حفظ كملف PDF» من نافذة الطباعة.</span>}
          </div>
          {exportError && <div className="no-print"><ErrorState message={exportError} /></div>}
          <Layout document={state.document} />
        </>
      )}
    </Shell>
  )
}

export function ReportPage({ registry = reportRegistry, exporters = defaultExporters }: { registry?: ReportRegistry; exporters?: Exporters }) {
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
  return <Runner key={definition.id} registry={registry} definition={definition} exporters={exporters} />
}
