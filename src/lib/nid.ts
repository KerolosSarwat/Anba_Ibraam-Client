/** معاينة احتياطية فقط؛ المرجع هو دالة قاعدة البيانات egyptian_national_id_birthdate */
export function nationalIdBirthDate(nid: string, now = new Date()): string | null {
  if (!/^[23]\d{13}$/.test(nid)) return null
  const year = (nid[0] === '2' ? 1900 : 2000) + Number(nid.slice(1, 3))
  const month = Number(nid.slice(3, 5))
  const day = Number(nid.slice(5, 7))
  const d = new Date(year, month - 1, day)
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day || d > now) return null
  return `${year}-${nid.slice(3, 5)}-${nid.slice(5, 7)}`
}
