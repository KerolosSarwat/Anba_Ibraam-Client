-- إصلاح "ليست لديك صلاحية". راجعه ثم شغله في Supabase > SQL Editor.
-- لا يغير الجداول ولا البيانات ولا سياسات RLS. يعمل كله أو لا يعمل منه شيء.
begin;

-- 1) دالتان تستدعيان public.is_manager / public.has_role وهما غير موجودتين (الدوال في private)
create or replace function private.is_manager()
returns boolean language sql stable security definer set search_path to 'public'
as $$ select private.has_role('admin') or private.has_role('supervisor') $$;

create or replace function private.can_access_family(_family_id uuid)
returns boolean language sql stable security definer set search_path to 'public'
as $$
  select private.is_manager() or exists (
    select 1 from public.family_assignments fa
    where fa.family_id = _family_id and fa.servant_id = auth.uid() and fa.unassigned_at is null)
$$;

-- 2) صلاحيات المستخدم المسجل فقط (لا شيء لغير المسجل). RLS تحدد الصفوف المسموحة.
grant select, insert, update on
  public.profiles, public.family_assignments, public.assistance_types, public.measurement_definitions
  to authenticated;
grant select, insert, update, delete on
  public.user_roles, public.families, public.family_members, public.education_records,
  public.employment_records, public.visits, public.assistance_records, public.assistance_items,
  public.clothing_measurements
  to authenticated;
grant select on public.audit_logs to authenticated;

-- 3) توليد كود الأسرة واستخراج تاريخ الميلاد يعملان بصلاحية المستخدم
grant usage on sequence public.family_code_seq to authenticated;
grant execute on function public.egyptian_national_id_birthdate(text) to authenticated;

commit;
