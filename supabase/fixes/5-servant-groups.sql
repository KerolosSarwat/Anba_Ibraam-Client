-- إنشاء مجموعات الخدام وإسناد الأسر للمجموعة مع الاحتفاظ بسجل الإسناد الفردي
create table if not exists public.servant_groups (
 id uuid primary key default gen_random_uuid(), name text not null check(length(trim(name)) between 2 and 100),
 notes text, created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.servant_group_members (
 id uuid primary key default gen_random_uuid(), group_id uuid not null references public.servant_groups(id) on delete cascade,
 servant_id uuid not null references public.profiles(id) on delete cascade, created_at timestamptz not null default now(),
 unique(group_id,servant_id)
);
create table if not exists public.family_group_assignments (
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families(id) on delete cascade,
 group_id uuid not null references public.servant_groups(id) on delete restrict,
 assigned_by uuid references auth.users(id) on delete set null, assigned_at timestamptz not null default now(),
 unassigned_at timestamptz, notes text
);
create unique index if not exists family_group_assignments_one_active on public.family_group_assignments(family_id) where unassigned_at is null;
create index if not exists servant_group_members_servant_idx on public.servant_group_members(servant_id);
create index if not exists family_group_assignments_group_idx on public.family_group_assignments(group_id) where unassigned_at is null;

-- مجموعة أولية لكل خادم كان لديه أسر مسندة؛ يمكن لمسؤول النظام دمجها أو إعادة تشكيلها.
insert into public.servant_groups(name)
select 'مجموعة '||p.full_name from public.family_assignments fa join public.profiles p on p.id=fa.servant_id
where fa.unassigned_at is null group by p.id,p.full_name on conflict do nothing;
insert into public.servant_group_members(group_id,servant_id)
select sg.id,p.id from public.profiles p join public.servant_groups sg on sg.name='مجموعة '||p.full_name
where exists(select 1 from public.family_assignments fa where fa.servant_id=p.id and fa.unassigned_at is null)
on conflict do nothing;
insert into public.family_group_assignments(family_id,group_id,assigned_by,assigned_at,notes)
select fa.family_id,gm.group_id,fa.assigned_by,fa.assigned_at,fa.notes
from public.family_assignments fa join public.servant_group_members gm on gm.servant_id=fa.servant_id
where fa.unassigned_at is null and not exists(select 1 from public.family_group_assignments fga where fga.family_id=fa.family_id and fga.unassigned_at is null)
on conflict do nothing;

alter table public.servant_groups enable row level security;
alter table public.servant_group_members enable row level security;
alter table public.family_group_assignments enable row level security;

create or replace function private.is_servant_group_member(_group_id uuid)
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.servant_group_members where group_id=_group_id and servant_id=auth.uid()) $$;
create or replace function private.shares_servant_group(_profile_id uuid)
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.servant_group_members mine join public.servant_group_members peer on peer.group_id=mine.group_id where mine.servant_id=auth.uid() and peer.servant_id=_profile_id) $$;

drop policy if exists servant_groups_select on public.servant_groups;
create policy servant_groups_select on public.servant_groups for select to authenticated using(private.is_manager() or private.has_role('service_secretary'::app_role) or private.is_servant_group_member(id));
drop policy if exists servant_groups_manage on public.servant_groups;
create policy servant_groups_manage on public.servant_groups for all to authenticated using(private.is_manager()) with check(private.is_manager());
drop policy if exists servant_group_members_select on public.servant_group_members;
create policy servant_group_members_select on public.servant_group_members for select to authenticated using(private.is_manager() or private.has_role('service_secretary'::app_role) or servant_id=auth.uid());
drop policy if exists servant_group_members_manage on public.servant_group_members;
create policy servant_group_members_manage on public.servant_group_members for all to authenticated using(private.is_manager()) with check(private.is_manager());
drop policy if exists family_group_assignments_select on public.family_group_assignments;
create policy family_group_assignments_select on public.family_group_assignments for select to authenticated using(private.is_manager() or private.has_role('service_secretary'::app_role) or private.is_servant_group_member(group_id));
drop policy if exists family_group_assignments_manage on public.family_group_assignments;
create policy family_group_assignments_manage on public.family_group_assignments for all to authenticated using(private.is_manager()) with check(private.is_manager());

create or replace function private.can_access_family(_family_id uuid)
returns boolean language sql stable security definer set search_path to 'public'
as $function$
 select private.is_manager()
 or exists(select 1 from public.family_group_assignments fga join public.servant_group_members gm on gm.group_id=fga.group_id where fga.family_id=_family_id and fga.unassigned_at is null and gm.servant_id=auth.uid())
 or exists(select 1 from public.family_assignments fa where fa.family_id=_family_id and fa.servant_id=auth.uid() and fa.unassigned_at is null)
$function$;
drop policy if exists profiles_select_group_peers on public.profiles;
create policy profiles_select_group_peers on public.profiles for select to authenticated using(private.shares_servant_group(id));

create or replace function public.set_servant_group_members(_group_id uuid,_servant_ids uuid[])
returns void language plpgsql security definer set search_path=public as $$
begin
 if not private.is_manager() then raise exception 'غير مصرح'; end if;
 if not exists(select 1 from public.servant_groups where id=_group_id) then raise exception 'المجموعة غير موجودة'; end if;
 update public.family_assignments fa set unassigned_at=now()
 where fa.unassigned_at is null
 and fa.servant_id in (select oldm.servant_id from public.servant_group_members oldm where oldm.group_id=_group_id and not (oldm.servant_id=any(coalesce(_servant_ids,'{}'::uuid[]))))
 and exists(select 1 from public.family_group_assignments fga where fga.group_id=_group_id and fga.family_id=fa.family_id and fga.unassigned_at is null);
 delete from public.servant_group_members where group_id=_group_id;
 insert into public.servant_group_members(group_id,servant_id)
 select _group_id,x from unnest(coalesce(_servant_ids,'{}'::uuid[])) x join public.profiles p on p.id=x and p.is_active
 on conflict(group_id,servant_id) do nothing;
end $$;
revoke all on function public.set_servant_group_members(uuid,uuid[]) from public;
grant execute on function public.set_servant_group_members(uuid,uuid[]) to authenticated;

-- Keep legacy individual assignments written by older app versions in sync with groups.
insert into public.family_group_assignments(family_id,group_id,assigned_by,assigned_at,notes)
select fa.family_id,gm.group_id,fa.assigned_by,fa.assigned_at,fa.notes
from public.family_assignments fa join public.servant_group_members gm on gm.servant_id=fa.servant_id
where fa.unassigned_at is null
and not exists(select 1 from public.family_group_assignments fga where fga.family_id=fa.family_id and fga.unassigned_at is null)
on conflict do nothing;

create or replace function private.sync_legacy_family_assignment()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_group_id uuid; v_name text;
begin
 if new.unassigned_at is not null then return new; end if;
 select group_id into v_group_id from public.servant_group_members where servant_id=new.servant_id order by created_at limit 1;
 if v_group_id is null then
   select full_name into v_name from public.profiles where id=new.servant_id;
   insert into public.servant_groups(name,created_by) values('مجموعة '||coalesce(v_name,'خادم'),new.assigned_by) returning id into v_group_id;
   insert into public.servant_group_members(group_id,servant_id) values(v_group_id,new.servant_id) on conflict(group_id,servant_id) do nothing;
 end if;
 update public.family_group_assignments set unassigned_at=now() where family_id=new.family_id and unassigned_at is null;
 insert into public.family_group_assignments(family_id,group_id,assigned_by,assigned_at,notes) values(new.family_id,v_group_id,new.assigned_by,new.assigned_at,new.notes);
 return new;
end $$;
drop trigger if exists sync_legacy_family_assignment on public.family_assignments;
create trigger sync_legacy_family_assignment after insert or update of family_id,servant_id,unassigned_at on public.family_assignments
for each row when (new.unassigned_at is null) execute function private.sync_legacy_family_assignment();
