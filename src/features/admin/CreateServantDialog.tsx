import { useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { useSave } from '../../lib/data'
import { db } from '../../lib/supabase'

const INPUT = 'min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100'

export function CreateServantDialog({ onClose }: { onClose: () => void }) {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')

  const save = useSave<void>(async () => {
    const { data, error } = await db().functions.invoke('admin-create-servant', {
      body: { full_name: fullName.trim(), email: email.trim(), phone, password },
    })
    if (error) {
      let message = error.message
      if (error.context instanceof Response) {
        const body = await error.context.json().catch(() => null)
        if (typeof body?.error === 'string') message = body.error
      }
      throw new Error(message)
    }
    if (data?.error) throw new Error(data.error)
    onClose()
  }, 'تم إنشاء حساب الخادم بنجاح. أصبح الحساب ظاهرًا في قائمة الخدام.')

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    save.mutate()
  }

  return (
    <Modal title="إضافة خادم جديد" onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4">
        <div className="grid gap-1">
          <label className="text-sm font-semibold" htmlFor="servant-name">اسم الخادم *</label>
          <input id="servant-name" className={INPUT} value={fullName} onChange={(e) => setFullName(e.target.value)} required minLength={2} maxLength={120} />
        </div>
        <div className="grid gap-1">
          <label className="text-sm font-semibold" htmlFor="servant-email">البريد الإلكتروني لتسجيل الدخول *</label>
          <input id="servant-email" className={INPUT} type="email" dir="ltr" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="grid gap-1">
          <label className="text-sm font-semibold" htmlFor="servant-phone">رقم الموبايل</label>
          <input id="servant-phone" className={INPUT} type="tel" dir="ltr" inputMode="numeric" pattern="[0-9]{11}" maxLength={11} value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 11))} />
          <p className="text-xs text-slate-500">اختياري، وإذا تم إدخاله يجب أن يتكون من 11 رقمًا.</p>
        </div>
        <div className="grid gap-1">
          <label className="text-sm font-semibold" htmlFor="servant-password">كلمة مرور مبدئية *</label>
          <input id="servant-password" className={INPUT} type="password" dir="ltr" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} maxLength={128} />
          <p className="text-xs text-slate-500">يتم تأكيد البريد تلقائيًا، ويمكن للخادم تسجيل الدخول بهذه البيانات.</p>
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>إلغاء</Button>
          <Button type="submit" loading={save.isPending}>إنشاء الحساب</Button>
        </div>
      </form>
    </Modal>
  )
}
