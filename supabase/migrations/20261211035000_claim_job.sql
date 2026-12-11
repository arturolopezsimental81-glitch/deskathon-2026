-- RF-WRK-01: the worker claims one job at a time with FOR UPDATE SKIP LOCKED, through RPC.
-- It takes the oldest queued job whose run_after has passed, or a running job whose lock is
-- older than 15 minutes (its worker died). Each claim counts one attempt (RNF-WRK-02).
create or replace function public.claim_job(p_worker text)
returns setof public.jobs
language sql
set search_path = ''
as $$
  update public.jobs as j
  set status = 'running', attempt = j.attempt + 1, locked_by = p_worker, locked_at = now()
  where j.id = (
    select q.id
    from public.jobs as q
    where (q.status = 'queued' and q.run_after <= now())
       or (q.status = 'running' and q.locked_at < now() - interval '15 minutes')
    order by q.run_after, q.created_at
    for update skip locked
    limit 1
  )
  returning j.*;
$$;

revoke execute on function public.claim_job(text) from public, anon, authenticated;
grant execute on function public.claim_job(text) to service_role;
