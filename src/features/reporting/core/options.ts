import { VISIT_TYPE } from '../../../types/labels'
import type { Option, OptionSource } from './filters'
import type { ReportQuery } from './query'

const byLabel = (a: Option, b: Option) => a.label.localeCompare(b.label, 'ar')

/**
 * خيارات الفلاتر المعتمدة على قاعدة البيانات. تُقرأ عبر طبقة القراءة نفسها (أعمدة صريحة وتحت RLS)،
 * فلا يرى المستخدم إلا ما يحق له.
 */
export async function loadOptions(source: OptionSource, query: ReportQuery): Promise<Option[]> {
  switch (source) {
    case 'families': {
      const rows = await query('families', { columns: ['display_name', 'family_code'] })
      return rows.map((r) => ({ value: r.id, label: `${r.display_name} (${r.family_code})` })).sort(byLabel)
    }
    case 'servants': {
      const rows = await query('profiles', { columns: ['full_name'] })
      return rows.map((r) => ({ value: r.id, label: r.full_name })).sort(byLabel)
    }
    case 'areas': {
      const rows = await query('families', { columns: ['area'] })
      const areas = [...new Set(rows.map((r) => r.area?.trim()).filter((a): a is string => !!a))]
      return areas.map((a) => ({ value: a, label: a })).sort(byLabel)
    }
    case 'assistanceTypes': {
      const rows = await query('assistance_types', { columns: ['name'] })
      return rows.map((r) => ({ value: r.id, label: r.name })).sort(byLabel)
    }
    case 'visitTypes':
      return Object.entries(VISIT_TYPE).map(([value, label]) => ({ value, label }))
  }
}
