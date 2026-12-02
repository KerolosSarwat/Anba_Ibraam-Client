import { CircleAlert, Inbox, LoaderCircle } from 'lucide-react'
import { Button } from './Button'

export function Loading({ full = false }: { full?: boolean }) {
  return (
    <div role="status" className={`grid place-items-center p-8 ${full ? 'min-h-dvh' : ''}`}>
      <LoaderCircle className="size-8 animate-spin text-brand-600" aria-hidden />
      <span className="sr-only">جارٍ التحميل</span>
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="grid justify-items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-6 text-center text-red-800">
      <CircleAlert className="size-7" aria-hidden />
      <p>{message}</p>
      {onRetry && <Button variant="secondary" onClick={onRetry}>إعادة المحاولة</Button>}
    </div>
  )
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="grid justify-items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
      <Inbox className="size-8 text-slate-400" aria-hidden />
      <p className="font-semibold">{title}</p>
      {hint && <p className="max-w-md text-sm text-slate-500">{hint}</p>}
    </div>
  )
}
