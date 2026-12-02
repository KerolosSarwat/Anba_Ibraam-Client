import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '../../components/ui/Button'
import type { OutputValues } from '../../components/ui/fields'
import { FormDialog } from '../../components/ui/FormDialog'
import { touched, updateRow, useSave, useTable } from '../../lib/data'
import { TextField } from '../../components/ui/TextField'
import { useToast } from '../../components/ui/toast-context'
import { errorMessage } from '../../lib/errors'
import { db } from '../../lib/supabase'
import { ROLE_LABELS } from '../../types/roles'
import { useCurrentUser } from '../auth/context'

const schema = z
  .object({
    password: z.string().min(8, 'كلمة المرور 8 أحرف على الأقل'),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'كلمتا المرور غير متطابقتين' })

function MyProfile() {
  const user = useCurrentUser()
  const profiles = useTable('profiles', { id: user.id })
  const [open, setOpen] = useState(false)
  const save = useSave(async (v: OutputValues) => {
    await updateRow('profiles', user.id, { full_name: v.full_name, phone: v.phone, ...touched() })
    setOpen(false)
  })
  return (
    <>
      <Button variant="secondary" className="justify-self-start" disabled={!profiles.data?.length} onClick={() => setOpen(true)}>تعديل الاسم والموبايل</Button>
      {open && <FormDialog title="تعديل بياناتي" initial={profiles.data![0]} pending={save.isPending} onClose={() => setOpen(false)} onSubmit={(v) => save.mutate(v)}
        fields={[{ name: 'full_name', label: 'الاسم', required: true }, { name: 'phone', label: 'الموبايل', type: 'tel' }]} />}
    </>
  )
}

export function AccountPage() {
  const user = useCurrentUser()
  const toast = useToast()
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { password: '', confirm: '' },
  })

  const submit = handleSubmit(async ({ password }) => {
    try {
      const { error } = await db().auth.updateUser({ password })
      if (error) throw error
      reset()
      toast('تم تغيير كلمة المرور')
    } catch (error) {
      toast(errorMessage(error), 'error')
    }
  })

  return (
    <div className="grid max-w-xl gap-6">
      <h1 className="text-2xl font-bold">إعدادات الحساب</h1>
      <dl className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 text-sm">
        {[['الاسم', user.fullName], ['البريد الإلكتروني', user.email], ['الدور', ROLE_LABELS[user.role]]].map(([k, v]) => (
          <div key={k} className="flex flex-wrap justify-between gap-2">
            <dt className="text-slate-500">{k}</dt>
            <dd className="font-semibold break-all"><bdi>{v}</bdi></dd>
          </div>
        ))}
      </dl>
      <MyProfile />
      <form onSubmit={submit} noValidate className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-bold">تغيير كلمة المرور</h2>
        <TextField label="كلمة المرور الجديدة" type="password" dir="ltr" autoComplete="new-password"
          error={errors.password?.message} {...register('password')} />
        <TextField label="تأكيد كلمة المرور" type="password" dir="ltr" autoComplete="new-password"
          error={errors.confirm?.message} {...register('confirm')} />
        <Button type="submit" loading={isSubmitting} className="justify-self-start">حفظ</Button>
      </form>
    </div>
  )
}
