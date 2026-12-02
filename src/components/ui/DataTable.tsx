import { useState, type ReactNode } from 'react'
import { Button } from './Button'
import { EmptyState } from './states'

export type Column<T> = { header: string; cell: (row: T) => ReactNode }
type Props<T> = {
  rows: T[]
  columns: Column<T>[]
  rowKey: (row: T) => string
  empty: string
  pageSize?: number
}

/** جدول مع Pagination. عند الطباعة تظهر كل الصفوف. */
export function DataTable<T>({ rows, columns, rowKey, empty, pageSize = 15 }: Props<T>) {
  const [page, setPage] = useState(0)
  if (!rows.length) return <EmptyState title={empty} />
  const pages = Math.ceil(rows.length / pageSize)
  const current = Math.min(page, pages - 1)

  return (
    <div className="grid gap-3">
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white print:overflow-visible">
        <table className="w-full text-sm">
          <thead className="bg-brand-50 text-brand-900">
            <tr>{columns.map((c) => <th key={c.header} className="whitespace-nowrap px-3 py-3 text-start font-bold">{c.header}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={rowKey(row)} className={`border-t border-slate-100 ${Math.floor(i / pageSize) === current ? '' : 'hidden print:table-row'}`}>
                {columns.map((c) => <td key={c.header} className="px-3 py-2 align-middle max-w-72 break-words min-w-24">{c.cell(row)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="no-print flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
        <span>العدد: {rows.length.toLocaleString('ar-EG')}</span>
        {pages > 1 && (
          <span className="flex items-center gap-2">
            <Button variant="secondary" disabled={current === 0} onClick={() => setPage(current - 1)}>السابق</Button>
            <span>{(current + 1).toLocaleString('ar-EG')} من {pages.toLocaleString('ar-EG')}</span>
            <Button variant="secondary" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>التالي</Button>
          </span>
        )}
      </div>
    </div>
  )
}
