import type { MeasurementDefinition, Member } from '../../types/db'

export const applicable = (d: MeasurementDefinition, m: Member) =>
  !d.applies_to_gender || d.applies_to_gender === 'unspecified' || m.gender === 'unspecified' || d.applies_to_gender === m.gender

/** predefined_options من نوع jsonb: ندعم قائمة قيم بسيطة */
export const optionList = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v) => typeof v === 'string' || typeof v === 'number').map(String) : []
