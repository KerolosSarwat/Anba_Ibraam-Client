-- إصلاح أمني (يُشغل بعد الملف 1): الحساب غير النشط لا يصل للبيانات ولا يعيد تفعيل نفسه.
-- يعدل دالتين ويضيف trigger واحدًا على profiles.
begin;

-- الدور لا يُحتسب إلا لحساب نشط (is_manager تعتمد على هذه الدالة)
create or replace function private.has_role(_role app_role)
returns boolean language sql stable security definer set search_path to 'public'
as $$
  select exists (
    select 1 from public.user_roles ur join public.profiles p on p.id = ur.user_id
    where ur.user_id = auth.uid() and ur.role = _role and p.is_active)
$$;

create or replace function private.can_access_family(_family_id uuid)
returns boolean language sql stable security definer set search_path to 'public'
as $$
  select private.is_manager() or exists (
    select 1 from public.family_assignments fa join public.profiles p on p.id = fa.servant_id
    where fa.family_id = _family_id and fa.servant_id = auth.uid()
      and fa.unassigned_at is null and p.is_active)
$$;

-- تغيير حالة التفعيل لمسؤول النظام فقط (أو من لوحة Supabase حيث auth.uid() فارغ)
create or replace function private.protect_profile_status()
returns trigger language plpgsql security definer set search_path to 'public'
as $$
begin
  if (new.is_active is distinct from old.is_active or new.id is distinct from old.id)
     and auth.uid() is not null and not private.has_role('admin') then
    raise exception 'only an admin can change account status' using errcode = '42501';
  end if;
  return new;
end $$;

drop trigger if exists protect_profile_status on public.profiles;
create trigger protect_profile_status before update on public.profiles
  for each row execute function private.protect_profile_status();

commit;
