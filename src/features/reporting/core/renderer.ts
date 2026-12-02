import type { ComponentType } from 'react'
import { ReportError } from './errors'
import type { ReportDocument } from './model'

/** pdf = حفظ من نافذة الطباعة بنفس قالب المعاينة */
export type ExportFormat = 'print' | 'pdf' | 'excel'
export const FORMAT_LABELS: Record<ExportFormat, string> = { print: 'طباعة', pdf: 'PDF', excel: 'Excel' }

/** قالب العرض لا يجلب بيانات: يستقبل المستند الجاهز فقط */
export type ReportLayout = ComponentType<{ document: ReportDocument }>

/** المصدّر لا يملك وصولًا للبيانات، فلا يمكنه تصدير غير ما في المعاينة */
export type Exporter = (document: ReportDocument) => Promise<void>
export type Exporters = Partial<Record<ExportFormat, Exporter>>

export async function exportReport(
  exporters: Exporters, allowed: readonly ExportFormat[], format: ExportFormat, document: ReportDocument,
) {
  const exporter = exporters[format]
  if (!allowed.includes(format) || !exporter) throw new ReportError('unsupported-format')
  if (document.empty) throw new ReportError('not-found', { message: 'لا توجد بيانات للتصدير.' })
  await exporter(document)
}
