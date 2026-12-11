-- RF-DAT-02: public buckets assets and scenes, private bucket meshy-raw.
--
-- Public buckets serve files by their public URL without any policy. There is no policy on
-- storage.objects for anon or authenticated, so nobody but the service role can upload,
-- list, overwrite or delete, and meshy-raw cannot be read from the browser at all.
insert into storage.buckets (id, name, public)
values
  ('assets', 'assets', true),
  ('scenes', 'scenes', true),
  ('meshy-raw', 'meshy-raw', false)
on conflict (id) do nothing;

-- RF-DAT-03: job_events in the Realtime publication. Realtime applies the table's RLS, so
-- anon receives the inserts through the job_events_public_read policy.
alter publication supabase_realtime add table public.job_events;
