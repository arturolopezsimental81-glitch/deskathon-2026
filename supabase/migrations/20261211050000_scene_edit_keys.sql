-- RF-API-03 and ADR-0003: the secret edit link. The API keeps only the SHA-256 hash of each scene's
-- edit key, in a private table: scenes is publicly readable, so the hash can never live there.
create table public.scene_edit_keys (
  scene_id uuid primary key references public.scenes (id) on delete cascade,
  key_hash text not null check (char_length(key_hash) = 64),
  created_at timestamptz not null default now()
);

alter table public.scene_edit_keys enable row level security;

-- No policies on purpose: only the service role (the API on the VPS) reads or writes it.
revoke all on table public.scene_edit_keys from anon, authenticated, public;
grant all on table public.scene_edit_keys to service_role;
