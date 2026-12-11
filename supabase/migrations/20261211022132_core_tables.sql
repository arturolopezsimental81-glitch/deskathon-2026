-- RF-DAT-01 and RNF-DAT-01: Zene's eight tables, each born with RLS on.
--
-- This project's default privileges grant anon and authenticated every privilege on new
-- tables in public, so enabling RLS is not enough: every table gets an explicit revoke.
-- anon only reads scenes, job_events and assets. Every write uses the service role from
-- the VPS (api and worker), which bypasses RLS.

-- Catalog of normalized .glb pieces (Kenney packs and Meshy results).
create table public.assets (
  id text primary key, -- 'kenney/altar_01'
  pack text not null,
  name text not null,
  tags text[] not null default '{}',
  category text,
  footprint_w integer not null check (footprint_w > 0), -- grid cells
  footprint_d integer not null check (footprint_d > 0), -- grid cells
  height_m numeric(6, 3) not null check (height_m > 0),
  tri_count integer check (tri_count >= 0),
  glb_path text not null,
  thumb_path text,
  license text not null,
  source_url text,
  origin text not null default 'library' check (origin in ('library', 'meshy')),
  created_at timestamptz not null default now()
);

create index assets_tags_idx on public.assets using gin (tags);

-- One row per scene. doc and version always point to the latest version.
create table public.scenes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (char_length(slug) between 4 and 32), -- public share link
  prompt text not null check (char_length(prompt) between 1 and 500),
  title text,
  status text not null default 'queued' check (status in ('queued', 'running', 'ready', 'failed')),
  doc jsonb, -- SceneDoc
  version integer not null default 0 check (version >= 0),
  web_glb text,
  ar_glb text,
  export_glb text,
  screenshot text,
  cost_usd numeric(10, 6) not null default 0 check (cost_usd >= 0),
  created_at timestamptz not null default now()
);

-- The conversation that edits a scene. Only the API and the editor read it.
create table public.scene_messages (
  id uuid primary key default gen_random_uuid(),
  scene_id uuid not null references public.scenes (id) on delete cascade,
  role text not null check (role in ('user', 'agent')),
  text text not null check (text <> ''),
  version integer check (version >= 0),
  created_at timestamptz not null default now()
);

create index scene_messages_scene_idx on public.scene_messages (scene_id, created_at);

-- Every version of a scene. Files live in scenes/{scene_id}/v{n}/ and are never overwritten.
create table public.scene_versions (
  scene_id uuid not null references public.scenes (id) on delete cascade,
  version integer not null check (version >= 1),
  doc jsonb not null,
  message_id uuid references public.scene_messages (id) on delete set null,
  web_glb text,
  ar_glb text,
  export_glb text,
  screenshot text,
  created_at timestamptz not null default now(),
  primary key (scene_id, version)
);

create index scene_versions_message_idx on public.scene_versions (message_id);

-- Work queue. The worker claims rows with FOR UPDATE SKIP LOCKED (RF-WRK-01).
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  scene_id uuid references public.scenes (id) on delete cascade,
  kind text not null check (kind in ('create_scene', 'edit_scene', 'meshy_asset', 'rebuild')),
  status text not null default 'queued' check (status in ('queued', 'running', 'done', 'failed')),
  attempt integer not null default 0 check (attempt >= 0),
  run_after timestamptz not null default now(),
  locked_by text,
  locked_at timestamptz,
  payload jsonb not null default '{}',
  error text,
  created_at timestamptz not null default now()
);

create index jobs_queue_idx on public.jobs (run_after) where status = 'queued';
create index jobs_scene_idx on public.jobs (scene_id);

-- The agents' timeline, streamed to the web and the panel through Realtime (RF-DAT-03).
-- 'error' carries the reason a scene ended up failed (RNF-WRK-02).
create table public.job_events (
  id bigint generated always as identity primary key,
  job_id uuid references public.jobs (id) on delete cascade,
  scene_id uuid not null references public.scenes (id) on delete cascade,
  ts timestamptz not null default now(),
  agent text not null check (agent in ('planner', 'placer', 'validator', 'reviewer', 'meshy')),
  kind text not null check (kind in ('plan', 'reject', 'fix', 'image', 'done', 'error')),
  message text not null default '',
  data jsonb not null default '{}'
);

create index job_events_scene_idx on public.job_events (scene_id, id);
create index job_events_job_idx on public.job_events (job_id);

-- Meshy cache: one task per normalized prompt, so a repeated prompt reuses the asset (RF-MSH-02).
create table public.meshy_tasks (
  id uuid primary key default gen_random_uuid(),
  meshy_task_id text unique, -- null until Meshy answers
  prompt_norm text not null unique,
  status text not null default 'pending',
  asset_id text references public.assets (id) on delete set null,
  credits integer check (credits >= 0),
  created_at timestamptz not null default now()
);

create index meshy_tasks_asset_idx on public.meshy_tasks (asset_id);

-- One row per model call: the cost per scene and the cost cap.
create table public.llm_calls (
  id bigint generated always as identity primary key,
  scene_id uuid references public.scenes (id) on delete cascade,
  model text not null,
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  cache_read_tokens integer not null default 0 check (cache_read_tokens >= 0),
  cache_write_tokens integer not null default 0 check (cache_write_tokens >= 0),
  cost_usd numeric(10, 6) not null default 0 check (cost_usd >= 0),
  ts timestamptz not null default now()
);

create index llm_calls_scene_idx on public.llm_calls (scene_id);

-- RLS on every table.
alter table public.assets enable row level security;
alter table public.scenes enable row level security;
alter table public.scene_messages enable row level security;
alter table public.scene_versions enable row level security;
alter table public.jobs enable row level security;
alter table public.job_events enable row level security;
alter table public.meshy_tasks enable row level security;
alter table public.llm_calls enable row level security;

-- Explicit revokes: the default privileges had granted everything to anon and authenticated.
revoke all on table
  public.assets, public.scenes, public.scene_messages, public.scene_versions,
  public.jobs, public.job_events, public.meshy_tasks, public.llm_calls
from anon, authenticated, public;

revoke all on sequence public.job_events_id_seq, public.llm_calls_id_seq
from anon, authenticated, public;

grant all on table
  public.assets, public.scenes, public.scene_messages, public.scene_versions,
  public.jobs, public.job_events, public.meshy_tasks, public.llm_calls
to service_role;

grant usage, select on sequence public.job_events_id_seq, public.llm_calls_id_seq to service_role;

-- Public reads: the share page, the AR page and the live timeline.
grant select on table public.assets, public.scenes, public.job_events to anon, authenticated;

create policy assets_public_read on public.assets
  for select to anon, authenticated using (true);

create policy scenes_public_read on public.scenes
  for select to anon, authenticated using (true);

create policy job_events_public_read on public.job_events
  for select to anon, authenticated using (true);

-- Closed by default from now on: new tables, sequences and functions created by postgres in
-- public no longer grant anything to anon or authenticated. Each migration grants what it needs.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on functions from anon, authenticated, public;
