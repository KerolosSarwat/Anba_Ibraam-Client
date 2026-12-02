import { ReportError, toReportError } from './errors'
import { describeFilters, parseFilters } from './filters'
import type { ReportDocument } from './model'
import { createReportQuery, type RowSource } from './query'
import type { ReportRegistry, ReportUser } from './registry'

export type RunRequest = {
  reportId: string
  filters: Record<string, unknown>
  user: ReportUser
  source: RowSource
  signal?: AbortSignal
  now?: Date
}

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.values(value).forEach(deepFreeze)
    Object.freeze(value)
  }
  return value
}

/**
 * المسار الوحيد لإنشاء تقرير: صلاحية ← تحقق من الفلاتر ← جلب ← لقطة ثابتة.
 * لا يحتفظ بأي ذاكرة مؤقتة؛ كل توليد يقرأ من قاعدة البيانات من جديد.
 */
export async function runReport(registry: ReportRegistry, request: RunRequest): Promise<ReportDocument> {
  const { user, source, signal, now = new Date() } = request
  try {
    const definition = registry.get(request.reportId, user.role)
    const filters = parseFilters(definition.filters, request.filters)
    signal?.throwIfAborted()
    const data = await definition.provide({ query: createReportQuery(source, signal), user, now, signal }, filters)
    if (signal?.aborted) throw new ReportError('cancelled')
    const { labels, ...content } = data
    return deepFreeze({
      ...content,
      reportId: definition.id,
      title: definition.titleAr,
      orientation: definition.orientation,
      generatedAt: now.toISOString(),
      generatedBy: user.fullName,
      filters: describeFilters(definition.filters, filters, (s, value) => labels?.[s]?.[value]),
    })
  } catch (error) {
    throw toReportError(error, signal)
  }
}
