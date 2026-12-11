import { withSupabase } from 'npm:@supabase/server'
const corsHeaders = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const handler = withSupabase({ auth: 'user' }, async (req, ctx) => {
  if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405, headers: corsHeaders })
  const uid = ctx.userClaims?.id
  if (!uid) return Response.json({ error: 'يجب تسجيل الدخول أولاً' }, { status: 401, headers: corsHeaders })
  const { data: roles, error: roleError } = await ctx.supabase.from('user_roles').select('role').eq('user_id', uid)
  if (roleError) return Response.json({ error: 'تعذر التحقق من الصلاحيات' }, { status: 500, headers: corsHeaders })
  if (!roles?.some((r) => r.role === 'admin')) return Response.json({ error: 'هذه العملية لمسؤول النظام فقط' }, { status: 403, headers: corsHeaders })
  const { data: profiles, error } = await ctx.supabaseAdmin.from('profiles').select('id, phone').not('phone', 'is', null)
  if (error) return Response.json({ error: 'تعذر قراءة أرقام الخدام' }, { status: 500, headers: corsHeaders })
  const seen = new Set<string>(); let updated = 0; let skipped = 0
  for (const p of profiles ?? []) {
    const phone = String(p.phone ?? '').replace(/\D/g, '')
    if (!/^01[0-9]{9}$/.test(phone) || seen.has(phone)) { skipped++; continue }
    seen.add(phone)
    const authPhone = '+20' + phone.slice(1)
    const result = await ctx.supabaseAdmin.auth.admin.updateUserById(p.id, { phone: authPhone, phone_confirm: true })
    if (result.error) skipped++; else updated++
  }
  return Response.json({ updated, skipped, message: 'تم تجهيز ' + updated + ' حسابًا للدخول برقم الموبايل' }, { headers: corsHeaders })
})
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  try {
    const response = await handler(req); const headers = new Headers(response.headers)
    for (const [key, value] of Object.entries(corsHeaders)) headers.set(key, value)
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : 'حدث خطأ غير متوقع' }, { status: 500, headers: corsHeaders })
  }
})