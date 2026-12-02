import { formatDate } from '../../../lib/format'
import { cairoDate } from '../core/dates'
import type { ReportDocument } from '../core/model'
import type { Exporters } from '../core/renderer'

/**
 * الطباعة وحفظ PDF يستخدمان نافذة طباعة المتصفح على نفس المستند المعروض.
 * عنوان الصفحة يصبح اسم الملف المقترح، ثم يُعاد كما كان.
 */
export async function printDocument(doc: ReportDocument, target: Window = window) {
  const previous = target.document.title
  target.document.title = `${doc.title} — ${formatDate(cairoDate(doc.generatedAt))}`
  try {
    target.print()
  } finally {
    target.document.title = previous
  }
}

export const browserExporters: Exporters = { print: printDocument, pdf: printDocument }
