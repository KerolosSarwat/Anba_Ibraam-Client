import type { Exporters } from '../core/renderer'
import { browserExporters } from './browserPrint'
import { exportExcel } from './excel'

/** كل المصدّرات تستقبل المستند المعروض نفسه فقط */
export const exporters: Exporters = { ...browserExporters, excel: (doc) => exportExcel(doc) }
