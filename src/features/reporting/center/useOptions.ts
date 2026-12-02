import { useQuery } from '@tanstack/react-query'
import { useCurrentUser } from '../../auth/context'
import { createSupabaseSource } from '../adapters/supabaseSource'
import type { OptionSource } from '../core/filters'
import { loadOptions } from '../core/options'
import { createReportQuery } from '../core/query'

/** مفتاح الذاكرة يشمل المستخدم، وتُمسح فور انتهاء الاستخدام فلا تبقى أسماء أسر بين الجلسات */
export function useOptions(source: OptionSource) {
  const { id } = useCurrentUser()
  return useQuery({
    queryKey: ['report-options', id, source],
    queryFn: ({ signal }) => loadOptions(source, createReportQuery(createSupabaseSource(), signal)),
    gcTime: 0,
    staleTime: 0,
  })
}
