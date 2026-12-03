import { createRegistry, type ReportDefinition } from '../core/registry'
import { familyReport } from './family/definition'

/**
 * سجل التقارير المعتمدة. إضافة تقرير = ملف تعريف في reports/<id>/ وسطر هنا.
 */
const definitions: ReportDefinition[] = [familyReport]

export const reportRegistry = createRegistry(definitions)
