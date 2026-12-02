import { useCallback, useEffect, useRef, useState } from 'react'
import { createSupabaseSource } from '../adapters/supabaseSource'
import { toReportError, type ReportError } from '../core/errors'
import type { ReportDocument } from '../core/model'
import type { ReportRegistry, ReportUser } from '../core/registry'
import { runReport } from '../core/run'
import type { RowSource } from '../core/query'

export type RunState =
  | { status: 'idle' }
  | { status: 'running' }
  | { status: 'done'; document: ReportDocument }
  | { status: 'error'; error: ReportError }

/** كل تشغيل يقرأ من قاعدة البيانات من جديد، ويُلغى التشغيل السابق. لا ذاكرة مؤقتة للنتائج. */
export function useReportRunner(registry: ReportRegistry, reportId: string, user: ReportUser, source?: RowSource) {
  const [state, setState] = useState<RunState>({ status: 'idle' })
  const controller = useRef<AbortController | null>(null)

  useEffect(() => () => controller.current?.abort(), [])

  const run = useCallback(async (filters: Record<string, unknown>) => {
    controller.current?.abort()
    const current = (controller.current = new AbortController())
    setState({ status: 'running' })
    try {
      const document = await runReport(registry, {
        reportId, filters, user, source: source ?? createSupabaseSource(), signal: current.signal,
      })
      if (!current.signal.aborted) setState({ status: 'done', document })
    } catch (error) {
      if (!current.signal.aborted) setState({ status: 'error', error: toReportError(error, current.signal) })
    }
  }, [registry, reportId, user, source])

  const clear = useCallback(() => {
    controller.current?.abort()
    setState({ status: 'idle' })
  }, [])

  return { state, run, clear }
}
