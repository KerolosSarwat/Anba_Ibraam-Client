import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal()
  }, [])
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose() }}
      className="m-auto max-h-[92dvh] w-[min(42rem,calc(100%-1rem))] rounded-2xl p-0 shadow-2xl backdrop:bg-black/40">
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3">
        <h2 id={id} className="text-lg font-bold">{title}</h2>
        <button type="button" onClick={onClose} aria-label="إغلاق" className="p-2"><X className="size-5" /></button>
      </div>
      <div className="p-5">{children}</div>
    </dialog>
  )
}
