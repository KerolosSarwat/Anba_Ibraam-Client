export type Option = { value: string; label: string }
export const toOptions = (map: Record<string, string>): Option[] =>
  Object.entries(map).map(([value, label]) => ({ value, label }))
/** قيمة غير معروفة (من قاعدة البيانات) تُعرض كما هي */
export const label = (map: Record<string, string>, value: string | null | undefined) =>
  value ? (map[value] ?? value) : '—'

export const GENDER = { male: 'ذكر', female: 'أنثى', unspecified: 'غير محدد' }
export const RELATIONSHIP = {
  head: 'رب الأسرة', spouse: 'زوج / زوجة', child: 'ابن / ابنة', parent: 'أب / أم',
  grandparent: 'جد / جدة', sibling: 'أخ / أخت', relative: 'قريب', other: 'أخرى',
}
export const LIFE = { living: 'على قيد الحياة', deceased: 'متوفى' }
export const MARITAL = { single: 'أعزب / آنسة', engaged: 'خاطب / مخطوبة', married: 'متزوج / ة', widowed: 'أرمل / ة', divorced: 'مطلق / ة', separated: 'منفصل / ة' }
export const VISIT_TYPE = { home: 'زيارة منزلية', phone: 'مكالمة هاتفية', church: 'مقابلة بالكنيسة', other: 'أخرى' }
export const INSTITUTION = { nursery: 'حضانة', school: 'مدرسة', institute: 'معهد', university: 'جامعة', none: 'غير ملتحق / أنهى الدراسة' }
export const STAGE = { kg: 'رياض أطفال', primary: 'ابتدائي', preparatory: 'إعدادي', secondary: 'ثانوي عام', technical: 'ثانوي فني' }
