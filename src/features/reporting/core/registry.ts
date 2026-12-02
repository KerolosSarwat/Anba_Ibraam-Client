import type { LucideIcon } from 'lucide-react'
import type { Role } from '../../../types/roles'
import { ReportError } from './errors'
import type { FilterDefinition, FilterValues, OptionSource } from './filters'
import type { Orientation, ReportContent } from './model'
import type { ReportQuery } from './query'
import type { ExportFormat, ReportLayout } from './renderer'

export const CATEGORIES = {
  families: 'تقارير الأسر',
  assistance: 'تقارير المساعدات',
  visits: 'الافتقاد والمتابعة',
  statistics: 'إحصاءات الخدمة',
  servants: 'تقارير الخدام',
  clothing: 'تقارير الملابس',
} as const
/** مسارات ثابتة تحت /reports لا يجوز استخدامها كمعرف تقرير */
export const RESERVED_IDS: readonly string[] = ['legacy']

export type Category = keyof typeof CATEGORIES

export type ReportUser = { id: string; fullName: string; role: Role }

export type ProviderContext = {
  query: ReportQuery
  user: ReportUser
  now: Date
  signal?: AbortSignal
}

/** مزود البيانات: يجلب تحت RLS ويحول إلى محتوى جاهز للعرض */
export type ReportData = ReportContent & {
  /** أسماء القيم المختارة من قاعدة البيانات لعرض الفلاتر داخل المستند */
  labels?: Partial<Record<OptionSource, Record<string, string>>>
}
export type DataProvider = (context: ProviderContext, filters: FilterValues) => Promise<ReportData>

export type ReportDefinition = {
  /** معرف ثابت يستخدم في الرابط */
  id: string
  title: string
  titleAr: string
  description: string
  category: Category
  icon: LucideIcon
  roles: readonly Role[]
  filters: FilterDefinition[]
  formats: readonly ExportFormat[]
  orientation: Orientation
  emptyMessage: string
  version: number
  provide: DataProvider
  /** قالب خاص؛ الافتراضي هو القالب المشترك */
  layout?: ReportLayout
}

export type ReportRegistry = {
  /** التقارير المتاحة للدور فقط */
  list(role: Role): ReportDefinition[]
  /** يرمي خطأ إن لم يوجد التقرير أو لم يُسمح به للدور */
  get(id: string, role: Role): ReportDefinition
}

/**
 * صلاحية الدور هنا لتنظيم الواجهة ومنع الطلب؛ الحماية الفعلية للبيانات هي RLS.
 */
export function createRegistry(definitions: readonly ReportDefinition[]): ReportRegistry {
  const byId = new Map<string, ReportDefinition>()
  for (const d of definitions) {
    const problem = !/^[a-z][a-z0-9-]*$/.test(d.id) || RESERVED_IDS.includes(d.id) ? 'invalid id'
      : byId.has(d.id) ? 'duplicate id'
      : !d.roles.length ? 'no roles'
      : !d.formats.length ? 'no formats'
      : new Set(d.filters.map((f) => f.id)).size !== d.filters.length ? 'duplicate filter id'
      : null
    if (problem) throw new Error(`Report "${d.id}": ${problem}`)
    byId.set(d.id, d)
  }
  return {
    list: (role) => [...byId.values()].filter((d) => d.roles.includes(role)),
    get: (id, role) => {
      const d = byId.get(id)
      if (!d) throw new ReportError('unknown-report')
      if (!d.roles.includes(role)) throw new ReportError('forbidden')
      return d
    },
  }
}
