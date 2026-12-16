-- Pin search_path on 5 functions flagged by the Supabase advisor (all refs already schema-qualified).
alter function public."current_role"() set search_path = public, pg_temp;
alter function public.current_unit_id() set search_path = public, pg_temp;
alter function public.my_units() set search_path = public, pg_temp;
alter function public.my_downline() set search_path = public, pg_temp;
alter function public.new_portal_token() set search_path = public, pg_temp;
