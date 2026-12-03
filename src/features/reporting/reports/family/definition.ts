import { Users } from 'lucide-react'
import type { ReportDefinition } from '../../core/registry'
import { DEFAULT_SECTIONS, SECTION_OPTIONS } from './build'
import { provideFamilyReport } from './data'

/** تقرير الأسرة الشامل. الرقم القومي غير مسموح أصلًا في طبقة القراءة. */
export const familyReport: ReportDefinition = {
  id: 'family-comprehensive',
  title: 'Comprehensive Family Report',
  titleAr: 'تقرير الأسرة الشامل',
  description: 'بيانات أسرة واحدة: الأفراد والتعليم والعمل والافتقاد والمساعدات والمقاسات، بأقسام اختيارية.',
  category: 'families',
  icon: Users,
  roles: ['admin', 'supervisor', 'servant'],
  filters: [
    { id: 'family', label: 'الأسرة', type: 'select', options: { source: 'families' }, required: true },
    { id: 'period', label: 'الفترة (للافتقاد والمساعدات)', type: 'dateRange' },
    { id: 'sections', label: 'الأقسام', type: 'sections', options: [...SECTION_OPTIONS], defaults: DEFAULT_SECTIONS },
  ],
  formats: ['print', 'pdf', 'excel'],
  orientation: 'portrait',
  emptyMessage: 'لا توجد بيانات لهذه الأسرة.',
  version: 1,
  provide: provideFamilyReport,
}
