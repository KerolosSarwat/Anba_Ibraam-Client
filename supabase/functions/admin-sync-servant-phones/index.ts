import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
})

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  try {
    const url = Deno.env.get('SUPABASE_URL')
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!url || !anonKey || !serviceKey) {
      console.error('Missing Supabase environment configuration')
      return json({ error: 'إعدادات الخدمة غير مكتملة. تواصل مع مسؤول النظام.' }, 500)
    }
    const authorization = req.headers.get('Authorization')
    if (!authorization?.startsWith('Bearer ')) return json({ error: 'يجب تسجيل الدخول أولاً' }, 401)

    const authClient = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
    const { data: authData, error: authError } = await authClient.auth.getUser(authorization.slice(7))
    if (authError || !authData.user) return json({ error: 'جلسة الدخول غير صالحة. سجل الدخول مرة أخرى.' }, 401)

    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
    const { data: roles, error: roleError } = await admin.from('user_roles').select('role').eq('user_id', authData.user.id)
    if (roleError) {
      console.error('Role lookup failed:', roleError.message)
      return json({ error: 'تعذر التحقق من صلاحيات مسؤول النظام' }, 500)
    }
    if (!roles?.some((r) => r.role === 'admin')) return json({ error: 'هذه العملية لمسؤول النظام فقط' }, 403)

    const { data: profiles, error: profilesError } = await admin.from('profiles').select('id, phone').not('phone', 'is', null)
    if (profilesError) {
      console.error('Profiles lookup failed:', profilesError.message)
      return json({ error: 'تعذر قراءة أرقام الخدام' }, 500)
    }

    const seen = new Set<string>()
    let updated = 0
    let skipped = 0
    const failures: string[] = []
    for (const profile of profiles ?? []) {
      const phone = String(profile.phone ?? '').replace(/\\D/g, '')
      if (!/^01[0-9]{9}$/.test(phone) || seen.has(phone)) { skipped++; continue }
      seen.add(phone)
      const { error } = await admin.auth.admin.updateUserById(profile.id, {
        phone: '+20' + phone.slice(1), phone_confirm: true,
      })
      if (error) {
        skipped++
        failures.push(error.message)
        console.warn('Phone sync skipped for profile', profile.id, error.message)
      } else updated++
    }
    return json({
      updated, skipped,
      message: 'تم تجهيز ' + updated + ' حسابًا للدخول برقم الموبايل',
      ...(failures.length ? { details: [...new Set(failures)].slice(0, 5) } : {}),
    })
  } catch (error) {
    console.error('Unexpected phone sync error:', error)
    return json({ error: error instanceof Error ? error.message : 'حدث خطأ غير متوقع أثناء تجهيز الحسابات' }, 500)
  }
})
