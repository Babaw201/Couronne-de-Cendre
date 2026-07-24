-- Couronne de Cendre — foundational multiplayer schema.
-- Public clients use a publishable key. Every exposed table has RLS enabled.

create schema if not exists private;

revoke all on schema private from public;
revoke all on schema private from anon;
revoke all on schema private from authenticated;
grant usage on schema private to authenticated;

create type public.unit_class as enum (
  'lord',
  'swordsman',
  'spearman',
  'archer',
  'crossbow',
  'knight',
  'scout'
);

create type public.soldier_status as enum (
  'ready',
  'wounded',
  'recovering',
  'retired'
);

create type public.building_kind as enum (
  'keep',
  'barracks',
  'infirmary',
  'forge',
  'stable',
  'market'
);

create type public.match_mode as enum ('turn_based', 'realtime');
create type public.match_status as enum (
  'awaiting_opponent',
  'active',
  'completed',
  'abandoned'
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null
    check (char_length(display_name) between 3 and 24),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.houses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users (id) on delete cascade,
  name text not null
    check (char_length(name) between 3 and 40),
  motto text not null default ''
    check (char_length(motto) <= 100),
  primary_color text not null default '#a8342f'
    check (primary_color ~ '^#[0-9a-fA-F]{6}$'),
  secondary_color text not null default '#e4cd89'
    check (secondary_color ~ '^#[0-9a-fA-F]{6}$'),
  emblem jsonb not null default '{}'::jsonb
    check (jsonb_typeof(emblem) = 'object'),
  keep_level smallint not null default 1
    check (keep_level between 1 and 10),
  command_points smallint not null default 100
    check (command_points between 1 and 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.kingdom_resources (
  house_id uuid primary key references public.houses (id) on delete cascade,
  gold integer not null default 500 check (gold >= 0),
  food integer not null default 500 check (food >= 0),
  wood integer not null default 250 check (wood >= 0),
  iron integer not null default 100 check (iron >= 0),
  updated_at timestamptz not null default now()
);

create table public.buildings (
  house_id uuid not null references public.houses (id) on delete cascade,
  kind public.building_kind not null,
  level smallint not null default 0 check (level between 0 and 10),
  upgrading_until timestamptz,
  updated_at timestamptz not null default now(),
  primary key (house_id, kind)
);

create table public.soldiers (
  id uuid primary key default gen_random_uuid(),
  house_id uuid not null references public.houses (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 40),
  class public.unit_class not null,
  level smallint not null default 1 check (level between 1 and 20),
  xp integer not null default 0 check (xp >= 0),
  mastery smallint not null default 55 check (mastery between 0 and 100),
  morale smallint not null default 60 check (morale between 0 and 100),
  endurance smallint not null default 60 check (endurance between 0 and 100),
  status public.soldier_status not null default 'ready',
  recovery_matches smallint not null default 0 check (recovery_matches between 0 and 20),
  scars jsonb not null default '[]'::jsonb
    check (
      case
        when jsonb_typeof(scars) = 'array' then jsonb_array_length(scars) <= 2
        else false
      end
    ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  mode public.match_mode not null default 'turn_based',
  status public.match_status not null default 'awaiting_opponent',
  player_one_house_id uuid not null references public.houses (id),
  player_two_house_id uuid references public.houses (id),
  active_house_id uuid references public.houses (id),
  winner_house_id uuid references public.houses (id),
  round integer not null default 1 check (round >= 1),
  map_key text not null default 'raven_ford'
    check (char_length(map_key) between 1 and 60),
  map_seed bigint not null default 1,
  weather text not null default 'mist'
    check (weather in ('clear', 'mist', 'rain', 'storm')),
  state jsonb not null default '{}'::jsonb
    check (jsonb_typeof(state) = 'object'),
  version bigint not null default 1 check (version >= 1),
  invite_code text not null unique
    default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))
    check (invite_code ~ '^[A-Z0-9]{8}$'),
  created_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,
  check (
    player_two_house_id is null
    or player_two_house_id <> player_one_house_id
  ),
  check (
    active_house_id is null
    or active_house_id = player_one_house_id
    or active_house_id = player_two_house_id
  ),
  check (
    winner_house_id is null
    or winner_house_id = player_one_house_id
    or winner_house_id = player_two_house_id
  )
);

create table public.match_actions (
  id bigint generated always as identity primary key,
  match_id uuid not null references public.matches (id) on delete cascade,
  actor_house_id uuid not null references public.houses (id),
  soldier_id uuid references public.soldiers (id),
  turn_number integer not null check (turn_number >= 1),
  action_type text not null
    check (action_type in ('move', 'attack', 'guard', 'end_activation', 'surrender')),
  client_action_id uuid not null default gen_random_uuid(),
  payload jsonb not null default '{}'::jsonb
    check (jsonb_typeof(payload) = 'object'),
  created_at timestamptz not null default now(),
  unique (match_id, client_action_id)
);

create index houses_owner_id_idx on public.houses (owner_id);
create index soldiers_house_id_idx on public.soldiers (house_id);
create index soldiers_house_status_idx on public.soldiers (house_id, status);
create index matches_player_one_idx on public.matches (player_one_house_id);
create index matches_player_two_idx on public.matches (player_two_house_id);
create index matches_status_created_idx on public.matches (status, created_at desc);
create index match_actions_match_id_idx on public.match_actions (match_id, id);
create index match_actions_actor_house_id_idx on public.match_actions (actor_house_id);

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function private.set_updated_at() from public;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function private.set_updated_at();

create trigger houses_set_updated_at
before update on public.houses
for each row execute function private.set_updated_at();

create trigger resources_set_updated_at
before update on public.kingdom_resources
for each row execute function private.set_updated_at();

create trigger buildings_set_updated_at
before update on public.buildings
for each row execute function private.set_updated_at();

create trigger soldiers_set_updated_at
before update on public.soldiers
for each row execute function private.set_updated_at();

create or replace function private.initialize_house()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.kingdom_resources (house_id)
  values (new.id);

  insert into public.buildings (house_id, kind, level)
  values
    (new.id, 'keep', 1),
    (new.id, 'barracks', 1),
    (new.id, 'infirmary', 1),
    (new.id, 'forge', 0),
    (new.id, 'stable', 0),
    (new.id, 'market', 0);

  return new;
end;
$$;

revoke all on function private.initialize_house() from public;
revoke all on function private.initialize_house() from anon;
revoke all on function private.initialize_house() from authenticated;

create trigger houses_initialize_kingdom
after insert on public.houses
for each row execute function private.initialize_house();

create or replace function private.can_access_match_topic(topic text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (select auth.uid()) is null
      or topic !~ '^game:[0-9a-f-]{36}:moves$'
      then false
    else exists (
        select 1
        from public.matches as match
        join public.houses as house
          on house.owner_id = (select auth.uid())
        where match.id = split_part(topic, ':', 2)::uuid
          and house.id in (
            match.player_one_house_id,
            match.player_two_house_id
          )
      )
  end;
$$;

revoke all on function private.can_access_match_topic(text) from public;
revoke all on function private.can_access_match_topic(text) from anon;
grant execute on function private.can_access_match_topic(text) to authenticated;

alter table public.profiles enable row level security;
alter table public.houses enable row level security;
alter table public.kingdom_resources enable row level security;
alter table public.buildings enable row level security;
alter table public.soldiers enable row level security;
alter table public.matches enable row level security;
alter table public.match_actions enable row level security;

create policy "Authenticated users can read profiles"
on public.profiles for select
to authenticated
using (true);

create policy "Users can create their own profile"
on public.profiles for insert
to authenticated
with check ((select auth.uid()) = id);

create policy "Users can update their own profile"
on public.profiles for update
to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

create policy "Authenticated users can read houses"
on public.houses for select
to authenticated
using (true);

create policy "Users can create their own house"
on public.houses for insert
to authenticated
with check ((select auth.uid()) = owner_id);

create policy "Owners can update their house"
on public.houses for update
to authenticated
using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);

create policy "Owners can delete their house"
on public.houses for delete
to authenticated
using ((select auth.uid()) = owner_id);

create policy "Owners can read kingdom resources"
on public.kingdom_resources for select
to authenticated
using (
  exists (
    select 1
    from public.houses as house
    where house.id = kingdom_resources.house_id
      and house.owner_id = (select auth.uid())
  )
);

create policy "Owners can update kingdom resources"
on public.kingdom_resources for update
to authenticated
using (
  exists (
    select 1
    from public.houses as house
    where house.id = kingdom_resources.house_id
      and house.owner_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1
    from public.houses as house
    where house.id = kingdom_resources.house_id
      and house.owner_id = (select auth.uid())
  )
);

create policy "Owners can read their buildings"
on public.buildings for select
to authenticated
using (
  exists (
    select 1
    from public.houses as house
    where house.id = buildings.house_id
      and house.owner_id = (select auth.uid())
  )
);

create policy "Owners can update their buildings"
on public.buildings for update
to authenticated
using (
  exists (
    select 1
    from public.houses as house
    where house.id = buildings.house_id
      and house.owner_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1
    from public.houses as house
    where house.id = buildings.house_id
      and house.owner_id = (select auth.uid())
  )
);

create policy "Authenticated users can scout soldiers"
on public.soldiers for select
to authenticated
using (true);

create policy "Owners can recruit soldiers"
on public.soldiers for insert
to authenticated
with check (
  exists (
    select 1
    from public.houses as house
    where house.id = soldiers.house_id
      and house.owner_id = (select auth.uid())
  )
);

create policy "Owners can update their soldiers"
on public.soldiers for update
to authenticated
using (
  exists (
    select 1
    from public.houses as house
    where house.id = soldiers.house_id
      and house.owner_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1
    from public.houses as house
    where house.id = soldiers.house_id
      and house.owner_id = (select auth.uid())
  )
);

create policy "Owners can retire their soldiers"
on public.soldiers for delete
to authenticated
using (
  exists (
    select 1
    from public.houses as house
    where house.id = soldiers.house_id
      and house.owner_id = (select auth.uid())
  )
);

create policy "Participants can read their matches"
on public.matches for select
to authenticated
using (
  exists (
    select 1
    from public.houses as house
    where house.owner_id = (select auth.uid())
      and house.id in (
        matches.player_one_house_id,
        matches.player_two_house_id
      )
  )
);

create policy "Owners can create a match invitation"
on public.matches for insert
to authenticated
with check (
  player_two_house_id is null
  and exists (
    select 1
    from public.houses as house
    where house.id = matches.player_one_house_id
      and house.owner_id = (select auth.uid())
  )
);

create policy "Participants can read match actions"
on public.match_actions for select
to authenticated
using (
  exists (
    select 1
    from public.matches as match
    join public.houses as house
      on house.owner_id = (select auth.uid())
    where match.id = match_actions.match_id
      and house.id in (
        match.player_one_house_id,
        match.player_two_house_id
      )
  )
);

create policy "Participants can submit their own actions"
on public.match_actions for insert
to authenticated
with check (
  exists (
    select 1
    from public.matches as match
    join public.houses as house
      on house.owner_id = (select auth.uid())
    where match.id = match_actions.match_id
      and match.status = 'active'
      and house.id = match_actions.actor_house_id
      and house.id in (
        match.player_one_house_id,
        match.player_two_house_id
      )
      and (
        match_actions.soldier_id is null
        or exists (
          select 1
          from public.soldiers as soldier
          where soldier.id = match_actions.soldier_id
            and soldier.house_id = match_actions.actor_house_id
        )
      )
  )
);

alter table realtime.messages enable row level security;

create policy "Match participants can receive private game events"
on realtime.messages for select
to authenticated
using (
  realtime.messages.extension in ('broadcast', 'presence')
  and private.can_access_match_topic((select realtime.topic()))
);

create policy "Match participants can send private game events"
on realtime.messages for insert
to authenticated
with check (
  realtime.messages.extension in ('broadcast', 'presence')
  and private.can_access_match_topic((select realtime.topic()))
);

grant select, insert, update, delete
on public.profiles, public.houses, public.kingdom_resources,
  public.buildings, public.soldiers, public.matches, public.match_actions
to authenticated;

grant usage, select on sequence public.match_actions_id_seq to authenticated;
grant usage, select on sequence public.match_actions_id_seq to service_role;

grant all
on public.profiles, public.houses, public.kingdom_resources,
  public.buildings, public.soldiers, public.matches, public.match_actions
to service_role;

comment on table public.matches is
  'Durable match state. Public clients may read matches, but authoritative state changes must run through trusted server code.';

comment on table public.match_actions is
  'Append-only action log. Validate gameplay rules in an Edge Function before production use.';
