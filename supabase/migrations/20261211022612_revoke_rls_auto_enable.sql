-- RNF-DAT-01: rls_auto_enable() is the event trigger function Supabase ships to turn RLS on for
-- every new table in public. It is SECURITY DEFINER and anon and authenticated could reach it
-- through /rest/v1/rpc. The event trigger keeps running it; nobody needs to call it by hand.
revoke execute on function public.rls_auto_enable() from anon, authenticated, public;
