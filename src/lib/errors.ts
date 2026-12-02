const CONSTRAINTS: Record<string, string> = {
  family_member_national_id_unique: 'هذا الرقم القومي مسجل لفرد آخر.',
  one_head_per_family: 'يوجد رب أسرة مسجل بالفعل لهذه الأسرة.',
  one_active_assignment_per_family: 'الأسرة مسندة لخادم بالفعل. حدّث الصفحة ثم حاول مرة أخرى.',
  families_family_code_key: 'تعذر توليد كود أسرة غير مكرر. حاول مرة أخرى أو تواصل مع المسؤول.',
  measurement_definitions_name_key: 'يوجد نوع مقاس بنفس الاسم.',
  national_id_digits: 'الرقم القومي يجب أن يكون 14 رقمًا.',
  income_nonnegative: 'الدخل لا يمكن أن يكون سالبًا.',
  assistance_value_nonnegative: 'القيمة لا يمكن أن تكون سالبة.',
  assistance_quantity_nonnegative: 'الكمية لا يمكن أن تكون سالبة.',
  measurement_value_present: 'أدخل قيمة المقاس.',
}

/** خطأ برسالة عربية جاهزة للعرض */
export class UserError extends Error {}

/** يحول أخطاء Supabase إلى رسائل عربية مفهومة دون كشف تفاصيل داخلية. */
export function errorMessage(error: unknown): string {
  if (error instanceof UserError) return error.message
  const e = error as { message?: string; code?: string } | null
  const message = e?.message ?? ''
  const constraint = Object.keys(CONSTRAINTS).find((name) => message.includes(`"${name}"`))
  if (constraint) return CONSTRAINTS[constraint]
  if (/invalid login credentials/i.test(message)) return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.'
  if (/email not confirmed/i.test(message)) return 'لم يتم تأكيد البريد الإلكتروني بعد. تواصل مع المسؤول.'
  if (/failed to fetch|network/i.test(message)) return 'تعذر الاتصال بالخادم. تحقق من الإنترنت وحاول مرة أخرى.'
  if (/rate limit/i.test(message)) return 'محاولات كثيرة. انتظر قليلًا ثم حاول مرة أخرى.'
  if (/different from the old/i.test(message)) return 'كلمة المرور الجديدة يجب أن تختلف عن الحالية.'
  // PGRST116: لم يرجع أي صف، غالبًا لأن RLS منعت التعديل
  if (e?.code === '42501' || e?.code === 'PGRST116') return 'ليست لديك صلاحية لتنفيذ هذا الإجراء.'
  if (e?.code === '23505') return 'هذا السجل موجود بالفعل.'
  if (e?.code === '23503') return 'لا يمكن تنفيذ الإجراء لارتباط السجل ببيانات أخرى.'
  if (e?.code === '42703' || e?.code === '42P01' || e?.code === 'PGRST205')
    return `بنية قاعدة البيانات لا تطابق ما يتوقعه التطبيق (${e.code}).`
  return 'حدث خطأ غير متوقع. حاول مرة أخرى.'
}
