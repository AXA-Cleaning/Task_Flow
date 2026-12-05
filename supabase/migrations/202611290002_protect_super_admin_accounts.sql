alter table public.profiles
  add column can_manage_super_admins boolean not null default false;

update public.profiles
set can_manage_super_admins = true
where username in ('arctic_admin', 'cleaning.axa')
  and role = 'super_admin';

alter table public.profiles
  add constraint profiles_super_admin_management_role_check
  check (not can_manage_super_admins or role = 'super_admin');

drop policy profile_update_self_preferences on public.profiles;
create policy profile_update_self_preferences on public.profiles for update to authenticated
  using (id=(select auth.uid()) and organisation_id=(select public.current_org_id()))
  with check (id=(select auth.uid()) and organisation_id=(select public.current_org_id())
    and role=(select public.current_app_role()) and is_active
    and must_reset_password=(select p.must_reset_password from public.profiles p where p.id=(select auth.uid()))
    and can_manage_users=(select p.can_manage_users from public.profiles p where p.id=(select auth.uid()))
    and can_manage_super_admins=(select p.can_manage_super_admins from public.profiles p where p.id=(select auth.uid()))
    and deleted_at is null);
