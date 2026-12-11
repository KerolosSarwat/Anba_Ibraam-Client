export const ROLES = ['admin', 'supervisor', 'service_secretary', 'servant'] as const
export type Role = (typeof ROLES)[number]

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'مسؤول النظام',
  supervisor: 'مشرف',
  service_secretary: 'أمين الخدمة',
  servant: 'خادم',
}

export const MANAGERS: readonly Role[] = ['admin', 'supervisor']
export const VISIT_REVIEWERS: readonly Role[] = ['admin', 'service_secretary']
