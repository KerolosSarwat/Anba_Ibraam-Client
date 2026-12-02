import { MANAGERS, ROLES, type Role } from '../../../types/roles'
import type { Category } from '../core/registry'

/**
 * التقارير القائمة قبل المحرك. تبقى تعمل كما هي وتُعرض في المركز حتى يحل محلها تقرير من السجل.
 * كل عنصر يشير إلى شاشة موجودة وتعمل فعلًا.
 */
export type LegacyReport = { id: string; titleAr: string; description: string; category: Category; to: string; roles: readonly Role[] }

export const LEGACY_REPORTS: readonly LegacyReport[] = [
  { id: 'families', titleAr: 'تقرير الأسر', description: 'قائمة الأسر مع المنطقة والخادم، وتصدير CSV وطباعة.', category: 'families', to: '/reports/legacy?r=families', roles: MANAGERS },
  { id: 'members', titleAr: 'تقرير الأفراد', description: 'قائمة أفراد الأسر مع التصفية بالمنطقة والخادم والنوع.', category: 'families', to: '/reports/legacy?r=members', roles: MANAGERS },
  { id: 'students', titleAr: 'تقرير الطلاب', description: 'أفراد الأسر الملتحقون بالدراسة حسب آخر سجل تعليم.', category: 'families', to: '/reports/legacy?r=students', roles: MANAGERS },
  { id: 'assistance', titleAr: 'تقرير المساعدات', description: 'سجلات المساعدات مع التصفية بالنوع والفترة.', category: 'assistance', to: '/reports/legacy?r=assistance', roles: MANAGERS },
  { id: 'visits', titleAr: 'تقرير الافتقاد', description: 'سجلات الافتقاد مع التصفية بالفترة والخادم.', category: 'visits', to: '/reports/legacy?r=visits', roles: MANAGERS },
  { id: 'servants', titleAr: 'تقرير الأسر حسب الخادم', description: 'توزيع الأسر على الخدام.', category: 'servants', to: '/reports/legacy?r=servants', roles: MANAGERS },
  { id: 'clothing', titleAr: 'تقرير ملابس العيد', description: 'مقاسات ملابس العيد للأفراد مع التصفية والطباعة.', category: 'clothing', to: '/clothing', roles: ROLES },
]
