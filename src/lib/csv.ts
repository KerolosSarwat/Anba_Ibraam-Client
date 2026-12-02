export type Cell = string | number | null | undefined

function escape(value: Cell) {
  let s = value == null ? '' : String(value)
  if (typeof value === 'string') {
    // إبقاء الأرقام ذات الصفر الأول (الموبايل) نصًا في Excel
    if (/^(0\d+|\d{12,})$/.test(s)) s = `\t${s}`
    // منع تنفيذ الصيغ عند فتح الملف
    else if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  }
  return `"${s.replace(/"/g, '""')}"`
}

/** BOM ليقرأ Excel العربية بشكل صحيح. يمكن إضافة تصدير xlsx لاحقًا بنفس المدخلات. */
export const toCsv = (headers: string[], rows: Cell[][]) =>
  '﻿' + [headers, ...rows].map((r) => r.map(escape).join(',')).join('\r\n')

export function downloadCsv(name: string, headers: string[], rows: Cell[][]) {
  const url = URL.createObjectURL(new Blob([toCsv(headers, rows)], { type: 'text/csv;charset=utf-8' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: `${name}.csv` })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
