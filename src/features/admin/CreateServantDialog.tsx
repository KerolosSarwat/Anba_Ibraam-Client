import { useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { useSave } from '../../lib/data'
import { db } from '../../lib/supabase'

const INPUT = 'min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100'

export function CreateServantDialog({ onClose }: { onClose: () => void }) {
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')

  const save = useSave<void>(async () => {
    const { data, error } = await db().functions.invoke('admin-create-servant', {
      body: { full_name: fullName.trim(), phone, password },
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
          <label className="text-sm font-semibold" htmlFor="servant-phone">رقم الموبايل لتسجيل الدخول *</label>
          <input id="servant-phone" className={INPUT} type="tel" dir="ltr" inputMode="numeric" pattern="01[0-9]{9}" maxLength={11} required value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 11))} />
          <p className="text-xs text-slate-500">يجب أن يكون رقمًا مصريًا مكونًا من 11 رقمًا وغير مستخدم بحساب آخر.</p>
        </div>
        <div className="grid gap-1">
          <label className="text-sm font-semibold" htmlFor="servant-password">كلمة مرور مبدئية *</label>
          <input id="servant-password" className={INPUT} type="password" dir="ltr" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} maxLength={128} />
          <p className="text-xs text-slate-500">يستطيع الخادم تسجيل الدخول برقم الموبايل وكلمة المرور.</p>
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>إلغاء</Button>
          <Button type="submit" loading={save.isPending}>إنشاء الحساب</Button>
        </div>
      </form>
    </Modal>
  )
}
