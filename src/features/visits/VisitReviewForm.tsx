import type { Field, OutputValues } from '../../components/ui/fields'
import { FormDialog } from '../../components/ui/FormDialog'
import { updateRow, useSave } from '../../lib/data'
import type { Visit } from '../../types/db'

export function VisitReviewForm({ visit, onClose }: { visit: Visit; onClose: () => void }) {
  const save = useSave(async (v: OutputValues) => {
    await updateRow('visits', visit.id, v)
    onClose()
  }, 'تم حفظ مراجعة الافتقاد')

  const fields: Field[] = [
    {
      name: 'review_status', label: 'نتيجة المراجعة', type: 'select', required: true,
      options: [
        { value: 'reviewed', label: 'تمت المراجعة' },
        { value: 'needs_followup', label: 'مطلوب استكمال أو متابعة' },
      ],
    },
    {
      name: 'review_notes', label: 'ملاحظات أمين الخدمة', type: 'textarea', wide: true,
      required: true, showIf: (values) => values.review_status === 'needs_followup',
      hint: 'اكتب ما المطلوب استكماله حتى تظهر الملاحظات للخادم.',
    },
  ]

  return (
    <FormDialog
      title="مراجعة الافتقاد"
      fields={fields}
      initial={{ review_status: visit.review_status === 'pending' ? 'reviewed' : visit.review_status, review_notes: visit.review_notes }}
      pending={save.isPending}
      onClose={onClose}
      onSubmit={(v) => save.mutate(v)}
    />
  )
}
