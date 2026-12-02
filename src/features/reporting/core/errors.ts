import { errorMessage } from '../../../lib/errors'

export type ReportErrorCode =
  | 'unknown-report' | 'forbidden' | 'invalid-filters' | 'not-found' | 'too-large'
  | 'data-changed' | 'unsafe-query' | 'unsupported-format' | 'cancelled' | 'query-failed'

const MESSAGES: Record<ReportErrorCode, string> = {
  'unknown-report': 'التقرير المطلوب غير موجود.',
  forbidden: 'ليست لديك صلاحية لهذا التقرير.',
  'invalid-filters': 'راجع قيم الفلاتر.',
  'not-found': 'البيانات المطلوبة غير موجودة أو ليست لديك صلاحية لعرضها.',
  'too-large': 'التقرير أكبر من الحد المسموح. ضيّق الفلاتر ثم أعد المحاولة.',
  'data-changed': 'تغيرت البيانات أثناء إنشاء التقرير. أعد المحاولة.',
  'unsafe-query': 'استعلام التقرير غير مسموح.',
  'unsupported-format': 'صيغة التصدير غير متاحة لهذا التقرير.',
  cancelled: 'تم إلغاء إنشاء التقرير.',
  'query-failed': 'تعذر جلب بيانات التقرير.',
}

export class ReportError extends Error {
  readonly code: ReportErrorCode
  /** أخطاء الحقول عند invalid-filters */
  readonly fields?: Record<string, string>

  constructor(code: ReportErrorCode, options: { message?: string; fields?: Record<string, string>; cause?: unknown } = {}) {
    super(options.message ?? MESSAGES[code], { cause: options.cause })
    this.name = 'ReportError'
    this.code = code
    this.fields = options.fields
  }
}

/** لا يُبتلع أي خطأ: يتحول إلى ReportError ويحتفظ بالأصل في cause */
export function toReportError(error: unknown, signal?: AbortSignal): ReportError {
  if (error instanceof ReportError) return error
  if (signal?.aborted || (error as { name?: string } | null)?.name === 'AbortError')
    return new ReportError('cancelled', { cause: error })
  const code = (error as { code?: string } | null)?.code
  if (code === '42501') return new ReportError('forbidden', { cause: error })
  return new ReportError('query-failed', { message: `${MESSAGES['query-failed']} ${errorMessage(error)}`, cause: error })
}
