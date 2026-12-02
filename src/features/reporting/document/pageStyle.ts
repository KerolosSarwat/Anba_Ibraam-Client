import type { ReportDocument } from '../core/model'
import { formatGenerated } from '../core/format'

export const SERVICE_NAME = 'خدمة الأنبا أبرام لأخوة الرب'

/** نص CSS آمن: لا يخرج من الاقتباس مهما كان محتواه */
export const cssString = (text: string) =>
  `"${text.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[\r\n\u2028\u2029]+/g, ' ').replace(/</g, '\\3C ')}"`

/**
 * قواعد صفحة A4 المسماة. الاسم يعزل المستند عن قاعدة الطباعة العامة (A4 أفقي) للتقارير القديمة.
 * أرقام الصفحات وعنوان التقرير في هوامش الصفحة (متصفحات كروم 131+؛ غير ذلك تُطبع الصفحة بدونها).
 */
export function pageStyle(doc: Pick<ReportDocument, 'title' | 'orientation' | 'generatedAt'>) {
  const name = `report-${doc.orientation}`
  const font = 'font: 9pt Cairo, sans-serif; color: #475569;'
  return `
@page ${name} {
  size: A4 ${doc.orientation}; margin: 18mm 12mm 16mm;
  @top-right { content: ${cssString(`${SERVICE_NAME} — ${doc.title}`)}; ${font} }
  @bottom-center { content: "صفحة " counter(page, arabic-indic) " من " counter(pages, arabic-indic); ${font} }
  @bottom-left { content: ${cssString(formatGenerated(doc.generatedAt))}; ${font} }
}
@page ${name}:first { @top-right { content: none } }
.report-doc.${name} { page: ${name}; }`
}
