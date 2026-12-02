// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { FileText } from 'lucide-react'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Role } from '../../../types/roles'
import { AuthContext } from '../../auth/context'
import { createRegistry, type ReportDefinition } from '../core/registry'
import { ReportCenterPage } from './ReportCenterPage'
import { ReportPage } from './ReportPage'

afterEach(cleanup)

const definition = (over: Partial<ReportDefinition> = {}): ReportDefinition => ({
  id: 'sample', title: 'Sample', titleAr: 'تقرير تجريبي للاختبار', description: 'وصف', category: 'assistance', icon: FileText,
  roles: ['admin', 'supervisor'], formats: ['print'], orientation: 'portrait', emptyMessage: 'لا توجد بيانات مطابقة', version: 1,
  filters: [
    { id: 'period', label: 'الفترة', type: 'dateRange' },
    { id: 'kind', label: 'النوع', type: 'select', options: [{ value: 'a', label: 'أ' }], required: true },
  ],
  provide: vi.fn(async () => ({ sections: [], empty: true })),
  ...over,
})

function mount(ui: ReactNode, role: Role, path = '/reports') {
  const session = { user: { id: 'u1', email: 'a@b.c' } }
  const auth = { loading: false, session, access: { status: 'ok', fullName: 'مستخدم', role }, error: null, retry: () => {}, signOut: async () => {} }
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthContext.Provider value={auth as never}>
        <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
}

describe('report center', () => {
  it('managers see real legacy reports grouped by category, with no empty categories', () => {
    mount(<ReportCenterPage registry={createRegistry([])} />, 'admin')
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    expect(headings).toEqual(['تقارير الأسر', 'تقارير المساعدات', 'الافتقاد والمتابعة', 'تقارير الخدام', 'تقارير الملابس'])
    expect(screen.getByRole('link', { name: /تقرير ملابس العيد/ })).toHaveProperty('pathname', '/clothing')
    expect(screen.getByRole('link', { name: /تقرير المساعدات/ }).getAttribute('href')).toBe('/reports/legacy?r=assistance')
  })

  it('a servant sees only what a servant may open', () => {
    mount(<ReportCenterPage registry={createRegistry([definition()])} />, 'servant')
    expect(screen.getAllByRole('link').map((l) => l.textContent)).toEqual([expect.stringContaining('تقرير ملابس العيد')])
    expect(screen.queryByText('تقرير تجريبي للاختبار')).toBeNull()
  })

  it('lists registry reports for permitted roles', () => {
    mount(<ReportCenterPage registry={createRegistry([definition()])} />, 'supervisor')
    expect(screen.getByRole('link', { name: /تقرير تجريبي للاختبار/ }).getAttribute('href')).toBe('/reports/sample')
  })
})

function openReport(registry: ReturnType<typeof createRegistry>, role: Role, id = 'sample') {
  return mount(<Routes><Route path="/reports/:id" element={<ReportPage registry={registry} />} /></Routes>, role, `/reports/${id}`)
}

describe('report page', () => {
  it('unknown and forbidden reports show an error and never call the provider', () => {
    const d = definition()
    openReport(createRegistry([d]), 'admin', 'missing')
    expect(screen.getByRole('alert').textContent).toContain('غير موجود')
    cleanup()
    openReport(createRegistry([d]), 'servant')
    expect(screen.getByRole('alert').textContent).toContain('ليست لديك صلاحية')
    expect(d.provide).not.toHaveBeenCalled()
  })

  it('validates filters before running, then resets', async () => {
    const d = definition()
    openReport(createRegistry([d]), 'admin')
    fireEvent.click(screen.getByRole('button', { name: 'إنشاء التقرير' }))
    expect((await screen.findAllByRole('alert')).map((a) => a.textContent)).toContain('هذا الفلتر مطلوب')
    expect(d.provide).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('النوع *'), { target: { value: 'a' } })
    fireEvent.change(screen.getByLabelText('الفترة — من'), { target: { value: '2026-03-02' } })
    fireEvent.change(screen.getByLabelText('الفترة — إلى'), { target: { value: '2026-03-01' } })
    fireEvent.click(screen.getByRole('button', { name: 'إنشاء التقرير' }))
    expect((await screen.findAllByRole('alert')).map((a) => a.textContent)).toContain('تاريخ البداية بعد تاريخ النهاية')
    expect(d.provide).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'إعادة ضبط' }))
    expect((screen.getByLabelText('النوع *') as HTMLSelectElement).value).toBe('')
    expect(screen.queryAllByRole('alert')).toHaveLength(0)
  })

  it('shows the empty state with the applied filters', async () => {
    const d = definition()
    openReport(createRegistry([d]), 'admin')
    fireEvent.change(screen.getByLabelText('النوع *'), { target: { value: 'a' } })
    fireEvent.click(screen.getByRole('button', { name: 'إنشاء التقرير' }))
    expect(await screen.findByText('لا توجد بيانات مطابقة')).toBeTruthy()
    expect(d.provide).toHaveBeenCalledTimes(1)
    expect(screen.getByText('النوع').closest('div')?.textContent).toBe('النوعأ')
    expect(screen.getByText(/بواسطة مستخدم/)).toBeTruthy()
  })

  it('shows provider failures instead of an empty result', async () => {
    const d = definition({ provide: async () => { throw { code: 'PGRST205', message: 'x' } } })
    openReport(createRegistry([d]), 'admin')
    fireEvent.change(screen.getByLabelText('النوع *'), { target: { value: 'a' } })
    fireEvent.click(screen.getByRole('button', { name: 'إنشاء التقرير' }))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('تعذر جلب بيانات التقرير'))
    expect(screen.queryByText('لا توجد بيانات مطابقة')).toBeNull()
  })

  it('refuses to display data when the report has no layout', async () => {
    const d = definition({ provide: async () => ({ sections: [{ kind: 'notes', id: 'n', title: 't', paragraphs: ['x'] }], empty: false }) })
    openReport(createRegistry([d]), 'admin')
    fireEvent.change(screen.getByLabelText('النوع *'), { target: { value: 'a' } })
    fireEvent.click(screen.getByRole('button', { name: 'إنشاء التقرير' }))
    expect(await screen.findByText('لا يوجد قالب عرض لهذا التقرير.')).toBeTruthy()
  })
})
