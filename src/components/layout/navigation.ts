import { BarChart3, ClipboardCheck, ClipboardList, HandHeart, Home, LayoutDashboard, Settings, Shirt, UserCheck, UserCog, Users, type LucideIcon } from 'lucide-react'
import { MANAGERS, VISIT_REVIEWERS, type Role } from '../../types/roles'

export type NavItem = { path: string; label: string; icon: LucideIcon; roles?: readonly Role[] }

export const NAV_ITEMS: NavItem[] = [
  { path: '/', label: 'لوحة المتابعة', icon: LayoutDashboard },
  { path: '/families', label: 'الأسر', icon: Home },
  { path: '/members', label: 'أفراد الأسر', icon: Users },
  { path: '/visits', label: 'الافتقاد', icon: ClipboardList },
  { path: '/visit-reviews', label: 'مراجعة الافتقادات', icon: ClipboardCheck, roles: VISIT_REVIEWERS },
  { path: '/assistance', label: 'المساعدات', icon: HandHeart },
  { path: '/clothing', label: 'ملابس العيد', icon: Shirt },
  { path: '/reports', label: 'التقارير', icon: BarChart3 },
  { path: '/servants', label: 'إدارة الخدام', icon: UserCog, roles: MANAGERS },
  { path: '/assignments', label: 'مجموعات الخدام وإسناد الأسر', icon: UserCheck, roles: MANAGERS },
  { path: '/account', label: 'إعدادات الحساب', icon: Settings },
]
