-- Scoped permissions for admin, supervisor, service secretary and servant.
-- Applied to the live Supabase project as part of this change.

create or replace function private.is_manager()
returns boolean language sql stable security definer set search_path=public
as $$ select private.has_role('admin'::public.app_role) $$;

create or replace function private.can_access_family(_family_id uuid)
returns boolean language sql stable security definer set search_path=public
as $$
 select private.has_role('admin'::public.app_role)
 or private.has_role('service_secretary'::public.app_role)
 or exists (
   select 1 from public.family_group_assignments fga
   join public.servant_group_members gm on gm.group_id=fga.group_id
   where fga.family_id=_family_id and fga.unassigned_at is null and gm.servant_id=auth.uid()
 )
 or exists (select 1 from public.family_assignments fa where fa.family_id=_family_id and fa.servant_id=auth.uid() and fa.unassigned_at is null)
 or exists (select 1 from public.families f where f.id=_family_id and f.created_by=auth.uid())
$$;

create or replace function private.can_manage_family(_family_id uuid)
returns boolean language sql stable security definer set search_path=public
as $$
 select private.has_role('admin'::public.app_role)
 or (
   private.has_role('supervisor'::public.app_role)
   and exists (
     select 1 from public.family_group_assignments fga
     join public.servant_group_members gm on gm.group_id=fga.group_id
     where fga.family_id=_family_id and fga.unassigned_at is null and gm.servant_id=auth.uid()
   )
 )
 or (
   private.has_role('servant'::public.app_role)
   and exists (select 1 from public.family_assignments fa where fa.family_id=_family_id and fa.servant_id=auth.uid() and fa.unassigned_at is null)
 )
$$;

drop policy if exists families_insert_manager on public.families;
create policy families_insert_authorized on public.families for insert to authenticated
with check (private.has_role('admin'::public.app_role) or private.has_role('supervisor'::public.app_role) or private.has_role('servant'::public.app_role));
drop policy if exists families_update_manager on public.families;
create policy families_update_scoped on public.families for update to authenticated
using (private.can_manage_family(id)) with check (private.can_manage_family(id));
drop policy if exists families_delete_admin on public.families;
create policy families_delete_scoped on public.families for delete to authenticated
using (private.has_role('admin'::public.app_role) or (private.has_role('supervisor'::public.app_role) and private.can_manage_family(id)));

drop policy if exists members_insert_access on public.family_members;
create policy members_insert_scoped on public.family_members for insert to authenticated
with check (
 private.has_role('admin'::public.app_role)
 or (private.has_role('supervisor'::public.app_role) and private.can_manage_family(family_id))
 or (private.has_role('servant'::public.app_role) and private.can_access_family(family_id))
);
drop policy if exists members_update on public.family_members;
create policy members_update_scoped on public.family_members for update to authenticated
using (private.can_manage_family(family_id)) with check (private.can_manage_family(family_id));
drop policy if exists members_delete_manager on public.family_members;
create policy members_delete_scoped on public.family_members for delete to authenticated
using (private.can_manage_family(family_id));

drop policy if exists visits_insert on public.visits;
create policy visits_insert_scoped on public.visits for insert to authenticated
with check (
 private.can_access_family(family_id) and not private.has_role('service_secretary'::public.app_role)
 and (private.has_role('admin'::public.app_role)
   or (private.has_role('supervisor'::public.app_role) and private.can_manage_family(family_id))
   or (private.has_role('servant'::public.app_role) and visited_by=auth.uid()))
);
drop policy if exists visits_update_service_secretary on public.visits;
drop policy if exists visits_update on public.visits;
create policy visits_update_scoped on public.visits for update to authenticated
using (
 private.has_role('admin'::public.app_role)
 or (private.has_role('supervisor'::public.app_role) and private.can_manage_family(family_id))
 or (visited_by=auth.uid() and private.can_access_family(family_id) and private.has_role('servant'::public.app_role))
)
with check (
 private.has_role('admin'::public.app_role)
 or (private.has_role('supervisor'::public.app_role) and private.can_manage_family(family_id))
 or (visited_by=auth.uid() and private.can_access_family(family_id) and private.has_role('servant'::public.app_role))
);
drop policy if exists visits_delete_manager on public.visits;
create policy visits_delete_scoped on public.visits for delete to authenticated
using (private.has_role('admin'::public.app_role) or (private.has_role('supervisor'::public.app_role) and private.can_manage_family(family_id)));

drop policy if exists education_manage_access on public.education_records;
create policy education_write_scoped on public.education_records for all to authenticated
using (private.can_access_family((select fm.family_id from public.family_members fm where fm.id=education_records.member_id))
       and not private.has_role('service_secretary'::public.app_role))
with check (private.can_access_family((select fm.family_id from public.family_members fm where fm.id=education_records.member_id))
       and not private.has_role('service_secretary'::public.app_role));

drop policy if exists employment_manage_access on public.employment_records;
create policy employment_write_scoped on public.employment_records for all to authenticated
using (private.can_access_family((select fm.family_id from public.family_members fm where fm.id=employment_records.member_id))
       and not private.has_role('service_secretary'::public.app_role))
with check (private.can_access_family((select fm.family_id from public.family_members fm where fm.id=employment_records.member_id))
       and not private.has_role('service_secretary'::public.app_role));

drop policy if exists clothing_manage on public.clothing_measurements;
create policy clothing_write_scoped on public.clothing_measurements for all to authenticated
using (not private.has_role('service_secretary'::public.app_role)
 and exists(select 1 from public.family_members fm where fm.id=clothing_measurements.member_id and private.can_access_family(fm.family_id)))
with check (not private.has_role('service_secretary'::public.app_role)
 and exists(select 1 from public.family_members fm where fm.id=clothing_measurements.member_id and private.can_access_family(fm.family_id)));

drop policy if exists assistance_insert on public.assistance_records;
create policy assistance_insert_scoped on public.assistance_records for insert to authenticated
with check (not private.has_role('service_secretary'::public.app_role) and private.can_access_family(family_id)
 and (private.has_role('admin'::public.app_role) or created_by=auth.uid()));
drop policy if exists assistance_update on public.assistance_records;
create policy assistance_update_scoped on public.assistance_records for update to authenticated
using (not private.has_role('service_secretary'::public.app_role) and private.can_access_family(family_id)
 and (private.has_role('admin'::public.app_role) or created_by=auth.uid()
      or (private.has_role('supervisor'::public.app_role) and private.can_manage_family(family_id))))
with check (not private.has_role('service_secretary'::public.app_role) and private.can_access_family(family_id));
drop policy if exists assistance_delete_manager on public.assistance_records;
create policy assistance_delete_scoped on public.assistance_records for delete to authenticated
using (private.has_role('admin'::public.app_role) or (private.has_role('supervisor'::public.app_role) and private.can_manage_family(family_id)));

drop policy if exists assistance_items_manage on public.assistance_items;
create policy assistance_items_write_scoped on public.assistance_items for all to authenticated
using (not private.has_role('service_secretary'::public.app_role)
 and exists(select 1 from public.assistance_records ar where ar.id=assistance_items.assistance_record_id
   and private.can_access_family(ar.family_id) and (private.has_role('admin'::public.app_role) or ar.created_by=auth.uid()
   or (private.has_role('supervisor'::public.app_role) and private.can_manage_family(ar.family_id)))))
with check (not private.has_role('service_secretary'::public.app_role)
 and exists(select 1 from public.assistance_records ar where ar.id=assistance_items.assistance_record_id
   and private.can_access_family(ar.family_id) and (private.has_role('admin'::public.app_role) or ar.created_by=auth.uid()
   or (private.has_role('supervisor'::public.app_role) and private.can_manage_family(ar.family_id)))));

drop policy if exists assignments_select on public.family_assignments;
create policy assignments_select on public.family_assignments for select to authenticated
using (private.is_manager() or private.has_role('service_secretary'::public.app_role) or servant_id=auth.uid());

create or replace function private.assign_new_family_to_creator_group()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_role public.app_role; v_group_id uuid; v_count integer;
begin
 select ur.role into v_role from public.user_roles ur where ur.user_id=new.created_by
 order by case ur.role when 'admin' then 1 when 'supervisor' then 2 when 'servant' then 3 else 4 end limit 1;
 if v_role='supervisor'::public.app_role then
   select count(*) into v_count from public.servant_group_members where servant_id=new.created_by;
   select group_id into v_group_id from public.servant_group_members where servant_id=new.created_by order by created_at limit 1;
   if v_count <> 1 then
     raise exception 'يجب أن يكون المشرف عضوًا في مجموعة واحدة فقط لإضافة أسرة. تواصل مع مسئول النظام لضبط عضويتك.';
   end if;
   insert into public.family_group_assignments(family_id,group_id,assigned_by) values(new.id,v_group_id,new.created_by);
 elsif v_role='servant'::public.app_role then
   select count(*) into v_count from public.servant_group_members where servant_id=new.created_by;
   if v_count=1 then
     select group_id into v_group_id from public.servant_group_members where servant_id=new.created_by order by created_at limit 1;
     insert into public.family_group_assignments(family_id,group_id,assigned_by) values(new.id,v_group_id,new.created_by);
   end if;
 end if;
 return new;
end $$;
drop trigger if exists assign_new_family_to_creator_group on public.families;
create trigger assign_new_family_to_creator_group after insert on public.families
for each row execute function private.assign_new_family_to_creator_group();

create or replace function public.admin_delete_servant_group(_group_id uuid)
returns void language plpgsql security definer set search_path=public as $$
begin
 if not private.has_role('admin'::public.app_role) then raise exception 'غير مصرح: مسئول النظام فقط'; end if;
 if not exists(select 1 from public.servant_groups where id=_group_id) then raise exception 'المجموعة غير موجودة'; end if;
 if exists(select 1 from public.family_group_assignments where group_id=_group_id and unassigned_at is null) then
   raise exception 'لا يمكن حذف المجموعة قبل إنهاء أو نقل إسناد الأسر النشطة';
 end if;
 delete from public.family_group_assignments where group_id=_group_id;
 delete from public.servant_groups where id=_group_id;
end $$;
revoke all on function public.admin_delete_servant_group(uuid) from public;
grant execute on function public.admin_delete_servant_group(uuid) to authenticated;
