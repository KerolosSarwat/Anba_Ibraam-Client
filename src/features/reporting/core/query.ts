import type { Tables } from '../../../types/db'
import { ReportError } from './errors'

/**
 * الأعمدة المسموح للتقارير بقراءتها. RLS تحمي الصفوف؛ هذه القائمة تقلل الأعمدة:
 * لا رقم قومي، ولا audit_logs، ولا user_roles.
 */
export const REPORT_COLUMNS = {
  families: ['id', 'family_code', 'display_name', 'address', 'area', 'notes', 'is_active', 'created_at'],
  family_members: ['id', 'family_id', 'full_name', 'birth_date', 'gender', 'relationship', 'relationship_note',
    'is_head_of_family', 'life_status', 'marital_status', 'phone', 'lives_with_family', 'notes', 'created_at'],
  family_assignments: ['id', 'family_id', 'servant_id', 'assigned_at', 'unassigned_at'],
  profiles: ['id', 'full_name'],
  education_records: ['id', 'member_id', 'education_stage', 'grade', 'class_section', 'school_name', 'institution_type',
    'university_name', 'faculty', 'department', 'academic_year', 'needs_study_assistance', 'study_assistance_notes', 'notes', 'created_at'],
  employment_records: ['id', 'member_id', 'is_employed', 'job_title', 'employer', 'monthly_income', 'currency', 'other_income', 'notes', 'created_at'],
  visits: ['id', 'family_id', 'visited_by', 'visit_date', 'visit_type', 'persons_met', 'summary', 'needs', 'notes', 'created_at'],
  assistance_types: ['id', 'name', 'is_active'],
  assistance_records: ['id', 'family_id', 'member_id', 'assistance_type_id', 'assistance_date', 'monetary_value', 'currency',
    'quantity', 'description', 'delivered_by', 'source', 'notes', 'created_at'],
  assistance_items: ['id', 'assistance_record_id', 'item_name', 'quantity', 'unit', 'description'],
  measurement_definitions: ['id', 'name', 'unit', 'measurement_type', 'applies_to_gender', 'is_active', 'created_at'],
  clothing_measurements: ['id', 'member_id', 'measurement_definition_id', 'value_text', 'value_numeric', 'recorded_at', 'created_at'],
} as const satisfies { [T in keyof Tables]?: readonly (keyof Tables[T])[] }

export type ReportTable = keyof typeof REPORT_COLUMNS
export type ReportColumn<T extends ReportTable> = (typeof REPORT_COLUMNS)[T][number] & keyof Tables[T]

export type Condition<C extends string = string> =
  | { column: C; op: 'eq'; value: string | boolean }
  | { column: C; op: 'gte' | 'lte' | 'lt'; value: string | number }
  | { column: C; op: 'in'; value: string[] }
  | { column: C; op: 'isNull' }

export type PageRequest = { table: ReportTable; columns: readonly string[]; where: readonly Condition[] }

/** منفذ الوصول للبيانات: Supabase في التطبيق، وبديل داخل الاختبارات فقط */
export type RowSource = {
  page(request: PageRequest, from: number, to: number, signal?: AbortSignal):
    Promise<{ rows: Record<string, unknown>[]; count: number | null }>
}

export const PAGE_SIZE = 1000
/** يحافظ على طول رابط الطلب ضمن الحدود */
export const IN_CHUNK = 100
export const MAX_ROWS = 20_000

export type SelectOptions<T extends ReportTable, K extends ReportColumn<T>> = {
  columns: readonly K[]
  where?: readonly Condition<ReportColumn<T>>[]
  maxRows?: number
}

/** كل صف يتضمن id دائمًا (يُجلب لاكتشاف التكرار) */
export type ReportRow<T extends ReportTable, K extends ReportColumn<T>> = Pick<Tables[T], K | Extract<'id', keyof Tables[T]>>

export type ReportQuery = <T extends ReportTable, K extends ReportColumn<T>>(
  table: T, options: SelectOptions<T, K>,
) => Promise<ReportRow<T, K>[]>

function checkAllowed(table: string, columns: readonly string[]) {
  const allowed: readonly string[] | undefined = Object.hasOwn(REPORT_COLUMNS, table)
    ? REPORT_COLUMNS[table as ReportTable] : undefined
  const bad = columns.find((c) => !allowed?.includes(c))
  if (!allowed || !columns.length || bad !== undefined)
    throw new ReportError('unsafe-query', { cause: new Error(`${table}.${bad ?? '(columns)'}`) })
}

/**
 * قراءة كاملة وآمنة: أعمدة صريحة، فلترة في قاعدة البيانات، تصفح، وإلغاء.
 * لا تُرجع نتيجة ناقصة أبدًا: إما الكل أو خطأ.
 */
export function createReportQuery(source: RowSource, signal?: AbortSignal): ReportQuery {
  return async <T extends ReportTable, K extends ReportColumn<T>>(table: T, options: SelectOptions<T, K>) => {
    const where: readonly Condition[] = options.where ?? []
    const maxRows = options.maxRows ?? MAX_ROWS
    checkAllowed(table, [...options.columns, ...where.map((c) => c.column)])
    // id مطلوب لاكتشاف التكرار بين الصفحات
    const columns = [...new Set<string>(['id', ...options.columns])]

    const inIndex = where.findIndex((c) => c.op === 'in')
    let variants: (readonly Condition[])[] = [where]
    if (inIndex >= 0) {
      if (where.filter((c) => c.op === 'in').length > 1) throw new ReportError('unsafe-query')
      const condition = where[inIndex] as Extract<Condition, { op: 'in' }>
      const values = [...new Set(condition.value)]
      variants = []
      for (let i = 0; i < values.length; i += IN_CHUNK)
        variants.push(where.map((c, j) => (j === inIndex ? { ...condition, value: values.slice(i, i + IN_CHUNK) } : c)))
    }

    const rows = new Map<unknown, Record<string, unknown>>()
    for (const variant of variants) {
      let received = 0
      let expected: number | null = null
      for (;;) {
        signal?.throwIfAborted()
        const page = await source.page({ table, columns, where: variant }, received, received + PAGE_SIZE - 1, signal)
        signal?.throwIfAborted()
        if (page.count === null) throw new ReportError('query-failed')
        // تغير العدد بين الصفحات يعني أن النتيجة لم تعد متسقة
        if (expected !== null && page.count !== expected) throw new ReportError('data-changed')
        expected = page.count
        if (page.count + (rows.size - received) > maxRows) throw new ReportError('too-large')
        for (const row of page.rows) {
          if (rows.has(row.id)) throw new ReportError('data-changed')
          rows.set(row.id, row)
        }
        received += page.rows.length
        if (received === page.count) break
        if (!page.rows.length || received > page.count) throw new ReportError('data-changed')
      }
    }
    return [...rows.values()] as ReportRow<T, K>[]
  }
}
