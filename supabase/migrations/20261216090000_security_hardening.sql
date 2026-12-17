-- Security hardening (Supabase advisor findings).
--
-- 1. SECURITY DEFINER helpers in `public` were executable by `anon` (and by
--    PUBLIC, which anon inherits). They return nothing useful without
--    auth.uid(), but they should not be callable through the anon RPC at all.
--    Logged-in users (`authenticated`) keep EXECUTE: RLS policies and the app
--    call them. Public pages (/f, /p, /join) use the service-role client, so
--    they are unaffected.
-- 2. Six tables had RLS on but no policy. Only the service role touches them
--    (it bypasses RLS), so add an explicit deny-all policy. No behaviour
--    change, it just makes the intent explicit and clears the advisor.

revoke execute on function public.can_manage_landing_page(uuid)    from public, anon;
revoke execute on function public.can_review_invite(uuid)          from public, anon;
revoke execute on function public.can_set_target_for(uuid)         from public, anon;
revoke execute on function public.clear_own_password_flag()        from public, anon;
revoke execute on function public.current_role()                   from public, anon;
revoke execute on function public.current_unit_id()                from public, anon;
revoke execute on function public.increment_template_usage(uuid)  from public, anon;
revoke execute on function public.my_downline()                    from public, anon;
revoke execute on function public.my_units()                       from public, anon;

grant execute on function public.can_manage_landing_page(uuid)    to authenticated;
grant execute on function public.can_review_invite(uuid)          to authenticated;
grant execute on function public.can_set_target_for(uuid)         to authenticated;
grant execute on function public.clear_own_password_flag()        to authenticated;
grant execute on function public.current_role()                   to authenticated;
grant execute on function public.current_unit_id()                to authenticated;
grant execute on function public.increment_template_usage(uuid)  to authenticated;
grant execute on function public.my_downline()                    to authenticated;
grant execute on function public.my_units()                       to authenticated;

-- Event-trigger helper: nobody needs to call it over the API.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array[
    'lead_distribution_runs', 'lead_distribution_schedules',
    'lead_import_batches', 'lead_import_rows',
    'rate_limits', 'weekly_report_runs'
  ] loop
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t) then
      execute format(
        'create policy "service role only" on public.%I for all to anon, authenticated using (false) with check (false)', t);
    end if;
  end loop;
end $$;
