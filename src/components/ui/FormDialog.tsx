import { zodResolver } from '@hookform/resolvers/zod'
import { useState, type ReactNode } from 'react'
import { useForm, useWatch, type UseFormRegisterReturn } from 'react-hook-form'
import { matches } from '../../lib/format'
import { Button } from './Button'
import { buildSchema, defaultsFor, optionsOf, toOutput, type Field, type FormValues, type OutputValues } from './fields'
import { Modal } from './Modal'

type Props = {
  title: string
  fields: Field[]
  initial?: object
  pending?: boolean
  onClose: () => void
  onSubmit: (values: OutputValues) => void
  /** محتوى إضافي يعتمد على قيم النموذج */
  children?: (values: FormValues) => ReactNode
}

const INPUT = 'min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100 aria-invalid:border-red-500'

function SelectInput({ field, values, registration, invalid, id }: {
  field: Field; values: FormValues; registration: UseFormRegisterReturn; invalid: boolean; id: string
}) {
  const [search, setSearch] = useState('')
  const options = optionsOf(field, values)
  const current = values[field.name]
  return (
    <>
      {field.searchable && (
        <input type="search" className={INPUT} placeholder="بحث..." aria-label={`بحث في ${field.label}`}
          value={search} onChange={(e) => setSearch(e.target.value)} />
      )}
      {/* key يعيد تطبيق القيمة عند تغير الخيارات */}
      <select id={id} key={options.map((o) => o.value).join()} className={INPUT} aria-invalid={invalid} {...registration}>
        <option value="">— اختر —</option>
        {options.filter((o) => o.value === current || matches(search, o.label)).map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </>
  )
}

export function FormDialog({ title, fields, initial, pending, onClose, onSubmit, children }: Props) {
  const { register, handleSubmit, control, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(buildSchema(fields)) as never,
    defaultValues: defaultsFor(fields, initial),
  })
  const values = { ...defaultsFor(fields, initial), ...useWatch({ control }) } as FormValues

  return (
    <Modal title={title} onClose={onClose}>
      <form noValidate onSubmit={handleSubmit((v) => onSubmit(toOutput(fields, v)))} className="grid gap-4 sm:grid-cols-2">
        {fields.filter((f) => !f.showIf || f.showIf(values)).map((f) => {
          const id = `f-${f.name}`
          const error = errors[f.name]?.message as string | undefined
          const wide = f.wide || f.type === 'textarea'
          if (f.type === 'checkbox')
            return (
              <label key={f.name} className="flex min-h-11 items-center gap-2 self-end text-sm font-semibold">
                <input type="checkbox" className="size-5 accent-brand-700" {...register(f.name)} />
                {f.label}
              </label>
            )
          return (
            <div key={f.name} className={`grid content-start gap-1 ${wide ? 'sm:col-span-2' : ''}`}>
              <label htmlFor={id} className="text-sm font-semibold">
                {f.label}{f.required && <span className="text-red-600"> *</span>}
              </label>
              {f.type === 'select' ? (
                <SelectInput id={id} field={f} values={values} registration={register(f.name)} invalid={!!error} />
              ) : f.type === 'textarea' ? (
                <textarea id={id} rows={3} className={`${INPUT} py-2`} {...register(f.name)} />
              ) : (
                <input id={id} className={INPUT} aria-invalid={!!error}
                  type={f.type === 'date' ? 'date' : f.type === 'tel' ? 'tel' : 'text'}
                  inputMode={f.type === 'number' ? 'decimal' : undefined} {...register(f.name)} />
              )}
              {f.hint && <p className="text-xs text-slate-500">{f.hint}</p>}
              {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
            </div>
          )
        })}
        {children && <div className="sm:col-span-2">{children(values)}</div>}
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button variant="secondary" onClick={onClose}>إلغاء</Button>
          <Button type="submit" loading={pending}>حفظ</Button>
        </div>
      </form>
    </Modal>
  )
}
