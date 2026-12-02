import { z } from 'zod'
import { latinDigits } from '../../lib/format'
import type { Option } from '../../types/labels'

export type FormValues = Record<string, string | boolean>
export type OutputValues = Record<string, string | number | boolean | null>

export type Field = {
  name: string
  label: string
  type?: 'text' | 'textarea' | 'number' | 'date' | 'select' | 'checkbox' | 'tel'
  required?: boolean
  options?: Option[] | ((v: FormValues) => Option[])
  /** قائمة طويلة مع مربع بحث */
  searchable?: boolean
  showIf?: (v: FormValues) => boolean
  /** رسالة خطأ أو null */
  validate?: (value: string, all: FormValues) => string | null
  hint?: string
  wide?: boolean
}

export const optionsOf = (f: Field, v: FormValues) => (typeof f.options === 'function' ? f.options(v) : (f.options ?? []))

export function buildSchema(fields: Field[]) {
  const shape = Object.fromEntries(fields.map((f) => [f.name, f.type === 'checkbox' ? z.boolean() : z.string()]))
  return z.object(shape).superRefine((raw, ctx) => {
    const values = raw as FormValues
    for (const f of fields) {
      if (f.type === 'checkbox' || (f.showIf && !f.showIf(values))) continue
      const value = String(values[f.name]).trim()
      let message: string | null = null
      if (!value) message = f.required ? 'هذا الحقل مطلوب' : null
      else if (f.type === 'number' && !(Number.isFinite(Number(latinDigits(value))) && Number(latinDigits(value)) >= 0))
        message = 'أدخل رقمًا صحيحًا غير سالب'
      else if (f.type === 'select' && f.required && !optionsOf(f, values).some((o) => o.value === value))
        message = 'اختر من القائمة'
      if (value) message ??= f.validate?.(value, values) ?? null
      if (message) ctx.addIssue({ code: 'custom', path: [f.name], message })
    }
  })
}

export function defaultsFor(fields: Field[], source: object = {}): FormValues {
  const s = source as Record<string, unknown>
  return Object.fromEntries(fields.map((f) => {
    const v = s[f.name]
    return [f.name, f.type === 'checkbox' ? Boolean(v) : v == null ? '' : String(v)]
  }))
}

/** الفارغ والمخفي يصبحان null */
export function toOutput(fields: Field[], values: FormValues): OutputValues {
  return Object.fromEntries(fields.map((f) => {
    const hidden = f.showIf ? !f.showIf(values) : false
    if (f.type === 'checkbox') return [f.name, hidden ? false : Boolean(values[f.name])]
    let v = String(values[f.name] ?? '').trim()
    if (f.type === 'number' || f.type === 'tel') v = latinDigits(v)
    if (hidden || !v) return [f.name, null]
    if (f.type === 'select' && !optionsOf(f, values).some((o) => o.value === v)) return [f.name, null]
    return [f.name, f.type === 'number' ? Number(v) : v]
  }))
}
