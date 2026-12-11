// مطابقة لبنية schema public الحالية
import type { Role } from './roles'

export type Gender = 'male' | 'female' | 'unspecified'
export type Relationship = 'head' | 'spouse' | 'child' | 'parent' | 'grandparent' | 'sibling' | 'relative' | 'other'
export type LifeStatus = 'living' | 'deceased'
export type VisitReviewStatus = 'pending' | 'reviewed' | 'needs_followup'

export type Profile = { id: string; full_name: string; phone: string | null; is_active: boolean; created_at: string }
export type UserRole = { user_id: string; role: Role }
export type Family = {
  id: string; family_code: string | null; display_name: string; address: string | null; area: string | null
  notes: string | null; is_active: boolean; created_at: string
}
export type Member = {
  id: string; family_id: string; full_name: string; national_id: string | null; birth_date: string | null
  gender: Gender; relationship: Relationship; relationship_note: string | null; is_head_of_family: boolean
  life_status: LifeStatus; marital_status: string | null; phone: string | null; lives_with_family: boolean
  notes: string | null; created_at: string
}
export type ServantGroup = { id: string; name: string; notes: string | null; created_by: string | null; created_at: string; updated_at: string }
export type ServantGroupMember = { id: string; group_id: string; servant_id: string; created_at: string }
export type FamilyGroupAssignment = { id: string; family_id: string; group_id: string; assigned_by: string | null; assigned_at: string; unassigned_at: string | null; notes: string | null }
export type Assignment = {
  id: string; family_id: string; servant_id: string; assigned_by: string | null
  assigned_at: string; unassigned_at: string | null; notes: string | null
}
export type Education = {
  id: string; member_id: string; education_stage: string | null; grade: string | null; class_section: string | null
  school_name: string | null; institution_type: string | null; university_name: string | null; faculty: string | null
  department: string | null; academic_year: string | null; needs_study_assistance: boolean
  study_assistance_notes: string | null; notes: string | null; created_at: string
}
export type Employment = {
  id: string; member_id: string; is_employed: boolean; job_title: string | null; employer: string | null
  monthly_income: number | null; currency: string; other_income: number | null; notes: string | null; created_at: string
}
export type Visit = {
  id: string; family_id: string; visited_by: string; visit_date: string; visit_type: string
  persons_met: string | null; summary: string | null; needs: string | null; notes: string | null; created_at: string
  review_status: VisitReviewStatus; review_notes: string | null; reviewed_by: string | null; reviewed_at: string | null
}
export type AssistanceType = { id: string; name: string; is_active: boolean }
export type Assistance = {
  id: string; family_id: string; member_id: string | null; assistance_type_id: string; assistance_date: string
  monetary_value: number | null; currency: string; quantity: number | null; description: string | null
  delivered_by: string | null; source: string | null; notes: string | null; created_by: string | null; created_at: string
}
export type AssistanceItem = {
  id: string; assistance_record_id: string; item_name: string; quantity: number | null
  unit: string | null; description: string | null
}
export type MeasurementDefinition = {
  id: string; name: string; measurement_type: string; unit: string | null; predefined_options: unknown
  applies_to_gender: Gender | null; is_active: boolean; created_at: string
}
export type Measurement = {
  id: string; member_id: string; measurement_definition_id: string; value_text: string | null
  value_numeric: number | null; recorded_at: string; notes: string | null; created_by: string | null; created_at: string
}

export type Tables = {
  profiles: Profile; user_roles: UserRole; families: Family; family_members: Member
  family_assignments: Assignment; servant_groups: ServantGroup; servant_group_members: ServantGroupMember; family_group_assignments: FamilyGroupAssignment; education_records: Education; employment_records: Employment
  visits: Visit; assistance_types: AssistanceType; assistance_records: Assistance
  assistance_items: AssistanceItem; measurement_definitions: MeasurementDefinition
  clothing_measurements: Measurement
}
