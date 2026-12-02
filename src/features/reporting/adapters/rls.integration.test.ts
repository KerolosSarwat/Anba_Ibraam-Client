/**
 * اختبار RLS عبر المحول الحقيقي مقابل PostgREST محلي ببيانات تجريبية. قراءة فقط.
 * يُتخطى ما لم يُضبط REPORT_TEST_URL وREPORT_TEST_JWT_SECRET، ويرفض أي خادم غير محلي.
 */
import { createClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { createReportQuery, type ReportTable } from '../core/query'
import { createSupabaseSource } from './supabaseSource'

declare const process: { env: Record<string, string | undefined> }
const url = process.env.REPORT_TEST_URL
const secret = process.env.REPORT_TEST_JWT_SECRET

const USER = { admin: 1, servant: 2, otherServant: 3 }
const userId = (n: number) => `00000000-0000-0000-0000-00000000000${n}`

const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')
const text = new TextEncoder()

async function sign(payload: object) {
  const body = [{ alg: 'HS256', typ: 'JWT' }, payload].map((o) => base64url(text.encode(JSON.stringify(o)))).join('.')
  const key = await crypto.subtle.importKey('raw', text.encode(secret!), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return `${body}.${base64url(new Uint8Array(await crypto.subtle.sign('HMAC', key, text.encode(body))))}`
}

function queryAs(n: number | null) {
  if (!['127.0.0.1', 'localhost'].includes(new URL(url!).hostname)) throw new Error('local server only')
  const token = sign(n === null ? { role: 'authenticated', exp: 4e9 } : { sub: userId(n), role: 'authenticated', exp: 4e9 })
  const client = createClient(url!, 'sb_publishable_test', {
    accessToken: () => token,
    global: { fetch: (input, init) => fetch(String(input).replace('/rest/v1', ''), init) },
  })
  return createReportQuery(createSupabaseSource(() => client))
}

const FAMILY_TABLES = ['families', 'visits', 'assistance_records', 'family_members'] as const satisfies readonly ReportTable[]
const familyIds = async (n: number | null, table: (typeof FAMILY_TABLES)[number]) => {
  const rows = table === 'families'
    ? (await queryAs(n)(table, { columns: ['id'] })).map((r) => r.id)
    : (await queryAs(n)(table, { columns: ['family_id'] })).map((r) => r.family_id)
  return [...new Set(rows)].sort()
}

describe.skipIf(!url || !secret)('RLS through the report data layer', () => {
  const [mine, others, ended] = ['1', '2', '3'].map((n) => `10000000-0000-0000-0000-00000000000${n}`)

  it.each(FAMILY_TABLES)('%s: admin sees all, each servant only active assignments', async (table) => {
    expect(await familyIds(USER.admin, table)).toEqual([mine, others, ended])
    expect(await familyIds(USER.servant, table)).toEqual([mine])
    expect(await familyIds(USER.otherServant, table)).toEqual([others])
    expect(await familyIds(null, table)).toEqual([])
  })

  it('asking for another family explicitly returns nothing', async () => {
    const rows = await queryAs(USER.servant)('visits', {
      columns: ['id', 'summary'], where: [{ column: 'family_id', op: 'in', value: [others, ended] }],
    })
    expect(rows).toEqual([])
  })

  it('child records follow family access', async () => {
    for (const table of ['education_records', 'employment_records', 'clothing_measurements'] as const) {
      expect(await queryAs(USER.admin)(table, { columns: ['member_id'] })).toHaveLength(3)
      expect(await queryAs(USER.servant)(table, { columns: ['member_id'] }))
        .toEqual([expect.objectContaining({ member_id: '20000000-0000-0000-0000-000000000001' })])
    }
    expect(await queryAs(USER.admin)('assistance_items', { columns: ['assistance_record_id'] })).toHaveLength(3)
    expect(await queryAs(USER.servant)('assistance_items', { columns: ['assistance_record_id'] })).toHaveLength(1)
  })

  it('a servant reads only their own profile', async () => {
    expect((await queryAs(USER.servant)('profiles', { columns: ['id'] })).map((r) => r.id)).toEqual([userId(USER.servant)])
  })

  it('timestamp filters work against the database', async () => {
    const rows = await queryAs(USER.admin)('families', {
      columns: ['id'], where: [{ column: 'created_at', op: 'lt', value: '2000-01-01T00:00:00.000Z' }],
    })
    expect(rows).toEqual([])
  })
})
