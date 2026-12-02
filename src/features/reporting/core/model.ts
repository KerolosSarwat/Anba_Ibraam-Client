/**
 * نموذج التقرير: لقطة بيانات واحدة محايدة عن العرض.
 * المعاينة والطباعة وExcel تقرأ نفس الكائن، فلا يختلف التصدير عن المعاينة.
 */
export type CellType = 'text' | 'number' | 'date' | 'money'

export type MoneyValue = { amount: number; currency: string }
/** null = غير مسجل. التواريخ نص ISO (yyyy-MM-dd) */
export type CellValue = string | number | MoneyValue | null

export type Column = { key: string; label: string; type: CellType }
export type Row = Record<string, CellValue>

export type DetailsSection = {
  kind: 'details'; id: string; title: string
  items: { label: string; type: CellType; value: CellValue }[]
}
export type TableSection = {
  kind: 'table'; id: string; title: string
  columns: Column[]; rows: Row[]; emptyText: string
  totals?: { label: string; value: CellValue; type: CellType }[]
}
/** كل مؤشر يوضح مقامه أو تعريفه */
export type MetricsSection = {
  kind: 'metrics'; id: string; title: string
  items: { label: string; value: CellValue; type: CellType; basis: string }[]
}
export type DistributionSection = {
  kind: 'distribution'; id: string; title: string
  /** المقام المعلن، ويشمل "غير مسجل" */
  total: number; basis: string
  items: { label: string; count: number }[]
}
export type NotesSection = { kind: 'notes'; id: string; title: string; paragraphs: string[] }

export type ReportSection = DetailsSection | TableSection | MetricsSection | DistributionSection | NotesSection

/** ما يرجعه مزود البيانات */
export type ReportContent = {
  sections: ReportSection[]
  /** true عندما لا توجد بيانات تستحق مستندًا */
  empty: boolean
  subtitle?: string
}

export type AppliedFilter = { label: string; value: string }

export type ReportDocument = ReportContent & {
  reportId: string
  title: string
  orientation: Orientation
  generatedAt: string
  generatedBy: string
  filters: AppliedFilter[]
}

export type Orientation = 'portrait' | 'landscape'
