import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Navigate, useLocation } from 'react-router-dom'
import { z } from 'zod'
import { Button } from '../../components/ui/Button'
import { TextField } from '../../components/ui/TextField'
import { Loading } from '../../components/ui/states'
import { errorMessage } from '../../lib/errors'
import { db } from '../../lib/supabase'
import { useAuth } from './context'

const schema = z.object({
  identifier: z.string().trim().refine((v) => /^01[0-9]{9}$/.test(v) || z.email().safeParse(v).success, 'أدخل رقم موبايل صحيحًا أو بريدًا إلكترونيًا صحيحًا'),
  password: z.string().min(1, 'أدخل كلمة المرور'),
})
type Values = z.infer<typeof schema>

export function LoginPage() {
  const { session, loading } = useAuth()
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/'
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { identifier: '', password: '' } })

  if (session) return <Navigate to={from} replace />
  if (loading) return <Loading full />

  const submit = handleSubmit(async (values) => {
    try {
      const credentials = /^01[0-9]{9}$/.test(values.identifier)
        ? { phone: '+20' + values.identifier.slice(1), password: values.password }
        : { email: values.identifier, password: values.password }
      const { error } = await db().auth.signInWithPassword(credentials)
      if (error) throw error
    } catch (error) {
      setError('root', { message: errorMessage(error) })
    }
  })

  return (
    <main className="grid min-h-dvh place-items-center bg-brand-900 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl sm:p-8">
        <h1 className="text-center text-xl font-bold leading-relaxed text-brand-900">
          خدمة الأنبا أبرام لأخوة الرب
        </h1>
        <p className="mt-1 mb-6 text-center text-sm text-slate-500">تسجيل دخول الخدام</p>
        <form onSubmit={submit} noValidate className="grid gap-4">
          <TextField label="رقم الموبايل أو البريد الإلكتروني" type="text" dir="ltr" autoComplete="username"
            error={errors.identifier?.message} {...register('identifier')} />
          <TextField label="كلمة المرور" type="password" dir="ltr" autoComplete="current-password"
            error={errors.password?.message} {...register('password')} />
          {errors.root && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {errors.root.message}
            </p>
          )}
          <Button type="submit" loading={isSubmitting}>دخول</Button>
        </form>
        <p className="mt-5 text-center text-xs text-slate-500">
          الحسابات يتم إنشاؤها بواسطة مسؤول الخدمة فقط.
        </p>
      </div>
    </main>
  )
}
