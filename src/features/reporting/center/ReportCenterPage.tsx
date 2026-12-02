import { ChevronLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge, PageHeader } from '../../../components/ui/page'
import { EmptyState } from '../../../components/ui/states'
import { useCurrentUser } from '../../auth/context'
import { CATEGORIES, type Category, type ReportRegistry } from '../core/registry'
import { reportRegistry } from '../reports'
import { LEGACY_REPORTS } from './legacy'

type Card = { key: string; title: string; description: string; to: string; Icon?: React.ComponentType<{ className?: string }>; legacy: boolean }

/** يعرض فقط التقارير المتاحة فعلًا لدور المستخدم، ولا يعرض فئة فارغة */
export function ReportCenterPage({ registry = reportRegistry }: { registry?: ReportRegistry }) {
  const { role } = useCurrentUser()
  const cards = new Map<Category, Card[]>()
  const add = (category: Category, card: Card) => cards.set(category, [...(cards.get(category) ?? []), card])

  for (const r of registry.list(role))
    add(r.category, { key: r.id, title: r.titleAr, description: r.description, to: `/reports/${r.id}`, Icon: r.icon, legacy: false })
  for (const r of LEGACY_REPORTS.filter((x) => x.roles.includes(role)))
    add(r.category, { key: `legacy-${r.id}`, title: r.titleAr, description: r.description, to: r.to, legacy: true })

  const categories = (Object.keys(CATEGORIES) as Category[]).filter((c) => cards.has(c))

  return (
    <div className="grid gap-6">
      <PageHeader title="مركز التقارير" />
      {categories.length === 0 && <EmptyState title="لا توجد تقارير متاحة لحسابك" />}
      {categories.map((category) => (
        <section key={category} aria-labelledby={`cat-${category}`} className="grid gap-3">
          <h2 id={`cat-${category}`} className="text-lg font-bold">{CATEGORIES[category]}</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {cards.get(category)!.map(({ key, title, description, to, Icon, legacy }) => (
              <li key={key}>
                <Link to={to} className="flex h-full items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 hover:border-brand-600 focus-visible:outline-2 focus-visible:outline-brand-600">
                  {Icon && <Icon className="mt-1 size-5 shrink-0 text-brand-700" aria-hidden />}
                  <span className="grid min-w-0 flex-1 gap-1">
                    <span className="flex flex-wrap items-center gap-2 font-bold">{title}{legacy && <Badge>تقرير قائم</Badge>}</span>
                    <span className="text-sm text-slate-600">{description}</span>
                  </span>
                  <ChevronLeft className="mt-1 size-4 shrink-0 text-slate-400" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
