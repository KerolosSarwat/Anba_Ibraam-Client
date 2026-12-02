import type { Field } from '../../components/ui/fields'
import { familyName } from '../../lib/domain'
import type { Family } from '../../types/db'

export const familyField = (families: Family[]): Field => ({
  name: 'family_id', label: 'الأسرة', type: 'select', required: true, searchable: true, wide: true,
  options: families.map((f) => ({ value: f.id, label: familyName(f) })).sort((a, b) => a.label.localeCompare(b.label, 'ar')),
})
