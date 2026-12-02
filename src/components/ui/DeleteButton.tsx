import { useState } from 'react'
import { deleteRow, useSave, type Table } from '../../lib/data'
import { ConfirmDialog } from './ConfirmDialog'
import { LinkButton } from './page'

export function DeleteButton({ table, id, what }: { table: Table; id: string; what: string }) {
  const [open, setOpen] = useState(false)
  const remove = useSave(() => deleteRow(table, id), 'تم الحذف')
  return (
    <>
      <LinkButton danger onClick={() => setOpen(true)}>حذف</LinkButton>
      {open && (
        <ConfirmDialog open title={`حذف ${what}`} message="لا يمكن التراجع عن الحذف. هل أنت متأكد؟" confirmLabel="حذف"
          onCancel={() => setOpen(false)} onConfirm={() => { setOpen(false); remove.mutate(undefined) }} />
      )}
    </>
  )
}
