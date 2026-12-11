import { withSupabase } from 'npm:@supabase/server'
const corsHeaders = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const handler = withSupabase({ auth: 'user' }, async (req, ctx) => {
  if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405, headers: corsHeaders })
  const userId = ctx.userClaims?.id
  if (!userId) return Response.json({ error: 'يجب تسجيل الدخول أولاً' }, { status: 401, headers: corsHeaders })
  const { data: roles, error: rolesError } = await ctx.supabase.from('user_roles').select('role').eq('user_id', userId)
  if (rolesError) return Response.json({ error: 'تعذر التحقق من صلاحيات المستخدم' }, { status: 500, headers: corsHeaders })
  if (!roles?.some((r) => r.role === 'admin')) return Response.json({ error: 'هذه العملية متاحة لمسؤول النظام فقط' }, { status: 403, headers: corsHeaders })
  let body: { password?: unknown; full_name?: unknown; phone?: unknown }
  try { body = await req.json() } catch { return Response.json({ error: 'بيانات الطلب غير صحيحة' }, { status: 400, headers: corsHeaders }) }
  const password = typeof body.password === 'string' ? body.password : ''
  const fullName = typeof body.full_name === 'string' ? body.full_name.trim() : ''
  const phone = typeof body.phone === 'string' ? body.phone.replace(/\D/g, '') : ''
  if (!/^01[0-9]{9}$/.test(phone)) return Response.json({ error: 'رقم الموبايل يجب أن يكون مصريًا ومكونًا من 11 رقمًا' }, { status: 400, headers: corsHeaders })
  if (password.length < 8 || password.length > 128) return Response.json({ error: 'كلمة المرور يجب أن تكون 8 أحرف على الأقل' }, { status: 400, headers: corsHeaders })
  if (fullName.length < 2 || fullName.length > 120) return Response.json({ error: 'أدخل اسمًا صحيحًا للخادم' }, { status: 400, headers: corsHeaders })
  const { data: existing } = await ctx.supabaseAdmin.from('profiles').select('id').eq('phone', phone).maybeSingle()
  if (existing) return Response.json({ error: 'رقم الموبايل مرتبط بحساب موجود بالفعل' }, { status: 409, headers: corsHeaders })
  const authPhone = '+20' + phone.slice(1)
  const { data, error } = await ctx.supabaseAdmin.auth.admin.createUser({ phone: authPhone, phone_confirm: true, password, user_metadata: { full_name: fullName, phone } })
  if (error) return Response.json({ error: error.message.toLowerCase().includes('already') ? 'رقم الموبايل مستخدم بالفعل' : error.message }, { status: 400, headers: corsHeaders })
  return Response.json({ id: data.user.id, phone: data.user.phone, message: 'تم إنشاء حساب الخادم بنجاح' }, { status: 201, headers: corsHeaders })
})
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  try { const response = await handler(req); const headers = new Headers(response.headers); for (const [key, value] of Object.entries(corsHeaders)) headers.set(key, value); return new Response(response.body, { status: response.status, statusText: response.statusText, headers }) }
  catch (error) { return Response.json({ error: error instanceof Error ? error.message : 'حدث خطأ غير متوقع' }, { status: 500, headers: corsHeaders }) }
})