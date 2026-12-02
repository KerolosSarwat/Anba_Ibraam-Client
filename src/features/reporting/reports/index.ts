import { createRegistry, type ReportDefinition } from '../core/registry'

/**
 * سجل التقارير المعتمدة. إضافة تقرير = ملف تعريف في reports/<id>/ وسطر هنا.
 * فارغ عمدًا في المرحلة 1: لا تظهر تقارير غير مكتملة.
 */
const definitions: ReportDefinition[] = []

export const reportRegistry = createRegistry(definitions)
