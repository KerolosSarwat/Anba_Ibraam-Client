import { lazy, Suspense, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from '../components/layout/AppLayout'
import { ToastProvider } from '../components/ui/ToastProvider'
import { PageHeader } from '../components/ui/page'
import { ErrorState, Loading } from '../components/ui/states'
import { AssignmentsPage } from '../features/admin/AssignmentsPage'
import { ServantsPage } from '../features/admin/ServantsPage'
import { AssistancePanel } from '../features/assistance/AssistancePanel'
import { ClothingPage } from '../features/clothing/ClothingPage'
import { FamiliesPage } from '../features/families/FamiliesPage'
import { FamilyPage } from '../features/families/FamilyPage'
import { MemberPage } from '../features/members/MemberPage'
import { MembersPage } from '../features/members/MembersPage'
import { ReportsPage } from '../features/reports/ReportsPage'
import { VisitsPanel } from '../features/visits/VisitsPanel'
import { AccountPage } from '../features/account/AccountPage'
import { AuthProvider } from '../features/auth/AuthProvider'
import { LoginPage } from '../features/auth/LoginPage'
import { RequireAuth, RequireRole } from '../features/auth/guards'
import { DashboardPage } from '../features/dashboard/DashboardPage'
import { configError } from '../lib/supabase'
import { MANAGERS, VISIT_REVIEWERS } from '../types/roles'

// مركز التقارير في حزمة منفصلة: لا يزيد حجم التحميل الأول
const ReportCenterPage = lazy(() => import('../features/reporting/center/ReportCenterPage').then((m) => ({ default: m.ReportCenterPage })))
const ReportPage = lazy(() => import('../features/reporting/center/ReportPage').then((m) => ({ default: m.ReportPage })))

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 30_000 } } })

const Page = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="grid gap-4"><PageHeader title={title} />{children}</div>
)

export function App() {
  if (configError) {
    return (
      <main className="mx-auto grid min-h-dvh max-w-lg place-content-center p-4">
        <ErrorState message={`${configError} راجع ملف README و .env.example.`} />
      </main>
    )
  }

  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route element={<RequireAuth />}>
                <Route element={<AppLayout />}>
                  <Route index element={<DashboardPage />} />
                  <Route path="families" element={<FamiliesPage />} />
                  <Route path="families/:id" element={<FamilyPage />} />
                  <Route path="members" element={<MembersPage />} />
                  <Route path="members/:id" element={<MemberPage />} />
                  <Route path="visits" element={<Page title="الافتقاد"><VisitsPanel /></Page>} />
                  <Route path="assistance" element={<Page title="المساعدات"><AssistancePanel /></Page>} />
                  <Route path="clothing" element={<ClothingPage />} />
                  <Route path="account" element={<AccountPage />} />
                  {/* مركز التقارير لكل الأدوار: كل تقرير يحدد أدواره، والبيانات تحميها RLS */}
                  <Route path="reports" element={<Suspense fallback={<Loading />}><ReportCenterPage /></Suspense>} />
                  <Route path="reports/:id" element={<Suspense fallback={<Loading />}><ReportPage /></Suspense>} />
                  <Route element={<RequireRole roles={VISIT_REVIEWERS} />}>
                    <Route path="visit-reviews" element={<Page title="مراجعة الافتقادات"><VisitsPanel reviewOnly /></Page>} />
                  </Route>
                  <Route element={<RequireRole roles={['admin']} />}>
                    <Route path="reports/legacy" element={<ReportsPage />} />
                    <Route path="servants" element={<ServantsPage />} />
                    <Route path="assignments" element={<AssignmentsPage />} />
                  </Route>
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Route>
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  )
}
