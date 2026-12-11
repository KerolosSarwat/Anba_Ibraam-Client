import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { DataTable } from '../../components/ui/DataTable'
import type { Field, OutputValues } from '../../components/ui/fields'
import { FormDialog } from '../../components/ui/FormDialog'
import { Badge, LinkButton, PageHeader, Ready, Tabs } from '../../components/ui/page'
import { insertRow, updateRow, useSave, useTable } from '../../lib/data'
import type { MeasurementDefinition } from '../../types/db'
import { GENDER, label, toOptions } from '../../types/labels'
import { useCurrentUser } from '../auth/context'
import { withCurrent } from '../members/options'
import { ClothingReport } from './ClothingReport'
import { optionList } from './definitions'

const TYPES = { numeric: 'رقمي', text: 'نصي' }

function DefinitionForm({ record, onClose }: { record?: MeasurementDefinition; onClose: () => void }) {
  const initialOptions = optionList(record?.predefined_options).join('، ')
  const save = useSave(async ({ options, ...v }: OutputValues) => {
    const list = String(options ?? '').split(/[,،]/).map((s) => s.trim()).filter(Boolean)
    // لا نستبدل قيمة jsonb القديمة إلا إذا غيّرها المستخدم
    const changed = String(options ?? '') !== initialOptions
    const payload = changed ? { ...v, predefined_options: list.length ? list : null } : v
    if (record) await updateRow('measurement_definitions', record.id, payload)
    else await insertRow('measurement_definitions', payload)
    onClose()
  })
  const fields: Field[] = [
    { name: 'name', label: 'اسم المقاس', required: true },
    { name: 'measurement_type', label: 'نوع القيمة', type: 'select', required: true, options: withCurrent(TYPES, record?.measurement_type) },
    { name: 'unit', label: 'الوحدة' },
    { name: 'applies_to_gender', label: 'ينطبق على', type: 'select', required: true, options: toOptions({ ...GENDER, unspecified: 'الجميع' }) },
    { name: 'options', label: 'اختيارات جاهزة (مفصولة بفاصلة)', wide: true },
    { name: 'is_active', label: 'نشط', type: 'checkbox' },
  ]
  return <FormDialog title={record ? 'تعديل نوع مقاس' : 'إضافة نوع مقاس'} fields={fields}
    initial={record ? { ...record, applies_to_gender: record.applies_to_gender ?? 'unspecified', options: initialOptions } : { measurement_type: 'text', applies_to_gender: 'unspecified', is_active: true }}
    pending={save.isPending} onClose={onClose} onSubmit={(v) => save.mutate(v)} />
}

function Definitions() {
  const definitions = useTable('measurement_definitions')
  const [dialog, setDialog] = useState<{ record?: MeasurementDefinition }>()
  return (
    <div className="grid gap-3">
      <Button className="justify-self-start" onClick={() => setDialog({})}>إضافة نوع مقاس</Button>
      <Ready queries={[definitions]}>
        {() => (
          <DataTable rows={definitions.data!} rowKey={(d) => d.id} empty="لا توجد أنواع مقاسات" columns={[
            { header: 'الاسم', cell: (d) => d.name },
            { header: 'النوع', cell: (d) => label(TYPES, d.measurement_type) },
            { header: 'الوحدة', cell: (d) => d.unit ?? '—' },
            { header: 'ينطبق على', cell: (d) => (!d.applies_to_gender || d.applies_to_gender === 'unspecified' ? 'الجميع' : label(GENDER, d.applies_to_gender)) },
            { header: 'الحالة', cell: (d) => <Badge tone={d.is_active ? 'green' : 'gray'}>{d.is_active ? 'نشط' : 'موقوف'}</Badge> },
            { header: 'الإجراءات', cell: (d) => <LinkButton onClick={() => setDialog({ record: d })}>تعديل</LinkButton> },
          ]} />
        )}
      </Ready>
      {dialog && <DefinitionForm record={dialog.record} onClose={() => setDialog(undefined)} />}
    </div>
  )
}

export function ClothingPage() {
  const manager = useCurrentUser().role === 'admin'
  const [tab, setTab] = useState('report')
  return (
    <div className="grid gap-4">
      <PageHeader title="ملابس العيد" />
      {manager && <Tabs active={tab} onChange={setTab} tabs={[{ value: 'report', label: 'تقرير المقاسات' }, { value: 'types', label: 'أنواع المقاسات' }]} />}
      {tab === 'types' && manager ? <Definitions /> : <ClothingReport />}
    </div>
  )
}
