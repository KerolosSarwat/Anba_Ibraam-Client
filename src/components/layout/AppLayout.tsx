import { LogOut, Menu, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth, useCurrentUser } from '../../features/auth/context'
import { ROLE_LABELS } from '../../types/roles'
import { ConfirmDialog } from '../ui/ConfirmDialog'
import { NAV_ITEMS } from './navigation'

export function AppLayout() {
  const { signOut } = useAuth()
  const user = useCurrentUser()
  const { pathname } = useLocation()
  // القائمة مفتوحة فقط للمسار الذي فُتحت فيه، فتُغلق تلقائيًا عند التنقل
  const [openAt, setOpenAt] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const open = openAt === pathname
  const items = NAV_ITEMS.filter((i) => !i.roles || i.roles.includes(user.role))

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpenAt(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <div className="min-h-dvh lg:ps-64 print:ps-0">
      {open && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setOpenAt(null)} />}
      <aside id="sidebar" className={`no-print fixed inset-y-0 start-0 z-40 flex w-64 flex-col bg-brand-900 text-white transition-all duration-200 ${open ? '' : 'max-lg:invisible max-lg:translate-x-full'}`}>
        <div className="flex items-start justify-between gap-2 border-b border-white/10 p-5">
          <p className="font-bold leading-relaxed">خدمة الأنبا أبرام لأخوة الرب</p>
          <button type="button" className="p-1 lg:hidden" onClick={() => setOpenAt(null)} aria-label="إغلاق القائمة">
            <X className="size-5" />
          </button>
        </div>
        <nav className="grid gap-1 overflow-y-auto p-3">
          {items.map(({ path, label, icon: Icon }) => (
            <NavLink key={path} to={path} end={path === '/'} onClick={() => setOpenAt(null)}
              className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-semibold ${isActive ? 'bg-white text-brand-900' : 'text-brand-100 hover:bg-white/10'}`}>
              <Icon className="size-5" aria-hidden />
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>

      <header className="no-print sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 lg:px-8">
        <button type="button" className="p-2 lg:hidden" onClick={() => setOpenAt(pathname)}
          aria-label="فتح القائمة" aria-expanded={open} aria-controls="sidebar">
          <Menu className="size-6" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{user.fullName || user.email}</p>
          <p className="text-xs text-slate-500">{ROLE_LABELS[user.role]}</p>
        </div>
        <button type="button" onClick={() => setConfirming(true)} className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-slate-600 hover:bg-slate-100">
          <LogOut className="size-5 -scale-x-100" aria-hidden />
          خروج
        </button>
      </header>

      <main className="mx-auto max-w-6xl p-4 lg:p-8 print:max-w-none print:p-0">
        <Outlet />
      </main>

      <ConfirmDialog open={confirming} title="تسجيل الخروج" message="هل تريد تسجيل الخروج من التطبيق؟"
        confirmLabel="تسجيل الخروج" onCancel={() => setConfirming(false)} onConfirm={() => void signOut()} />
    </div>
  )
}
