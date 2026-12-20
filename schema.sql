-- =====================================================================
-- CineLog schema for Supabase (Postgres)
-- Run the whole file once in: Supabase dashboard -> SQL Editor -> New query
-- =====================================================================

-- ---------- Types ----------
create type public.title_type as enum ('movie', 'series');

-- ---------- Profiles (one row per auth user) ----------
create table public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  username     text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  display_name text check (char_length(display_name) <= 40),
  avatar_url   text,
  bio          text check (char_length(bio) <= 160),
  persona      text,                      -- computed in the app, stored for profile display
  created_at   timestamptz not null default now()
);

-- Auto-create a profile when someone signs up
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    'user_' || substr(replace(new.id::text, '-', ''), 1, 8),
    coalesce(new.raw_user_meta_data ->> 'display_name', 'New viewer')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Titles (local cache of TMDB data) ----------
create table public.titles (
  id                bigint generated always as identity primary key,
  tmdb_id           integer not null,
  type              public.title_type not null,
  name              text not null,
  poster_path       text,
  backdrop_path     text,
  overview          text,
  release_year      integer,
  runtime_minutes   integer,              -- movie runtime, or average episode runtime for series
  episode_count     integer,              -- series only
  genres            text[] not null default '{}',
  original_language text,
  cached_at         timestamptz not null default now(),
  unique (tmdb_id, type)
);

-- ---------- Watch logs (history, ratings, reviews) ----------
create table public.watch_logs (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.profiles(id) on delete cascade,
  title_id         bigint not null references public.titles(id) on delete cascade,
  rating           numeric(2,1) check (rating is null or (rating between 0.5 and 5 and rating * 2 = floor(rating * 2))),
  review           text check (char_length(review) <= 500),
  watched_on       date not null default current_date,
  episodes_watched integer check (episodes_watched is null or episodes_watched >= 0),  -- series only
  created_at       timestamptz not null default now(),
  unique (user_id, title_id)
);

-- ---------- Collections (custom or auto-grouped watchlists) ----------
create table public.collections (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 40),
  type       public.title_type not null,   -- a list holds movies OR series, never both
  kind       text not null default 'custom' check (kind in ('custom', 'auto_genre', 'auto_language')),
  position   integer not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, name, type)
);

create table public.collection_items (
  collection_id  uuid not null references public.collections(id) on delete cascade,
  title_id       bigint not null references public.titles(id) on delete cascade,
  top_pick_rank  smallint check (top_pick_rank between 1 and 3),  -- manual pin for profile shelf
  added_at       timestamptz not null default now(),
  primary key (collection_id, title_id)
);

-- Only one title per pinned rank in a collection
create unique index collection_top_pick_unique
  on public.collection_items (collection_id, top_pick_rank)
  where top_pick_rank is not null;

-- A list's type must match the type of every title inside it
create function public.enforce_item_type()
returns trigger
language plpgsql
as $$
begin
  if (select type from public.collections where id = new.collection_id)
     <> (select type from public.titles where id = new.title_id) then
    raise exception 'Title type does not match list type';
  end if;
  return new;
end;
$$;

create trigger collection_items_type_check
  before insert or update on public.collection_items
  for each row execute function public.enforce_item_type();

-- ---------- Social ----------
create table public.follows (
  follower_id  uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create table public.comments (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  title_id   bigint not null references public.titles(id) on delete cascade,
  parent_id  uuid references public.comments(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

create table public.review_likes (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  log_id     uuid not null references public.watch_logs(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, log_id)
);

create table public.reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('comment', 'review', 'profile')),
  target_id   uuid not null,
  reason      text check (char_length(reason) <= 300),
  created_at  timestamptz not null default now()
);

-- ---------- Indexes ----------
create index watch_logs_user_idx     on public.watch_logs (user_id, created_at desc);
create index watch_logs_title_idx    on public.watch_logs (title_id);
create index follows_following_idx   on public.follows (following_id);
create index comments_title_idx      on public.comments (title_id, created_at);
create index collection_items_title  on public.collection_items (title_id);
create index collections_user_idx    on public.collections (user_id, type, position);

-- =====================================================================
-- Stats and feed (computed in the database, not on the phone)
-- =====================================================================

-- Total hours and counts per user. Movies = runtime, series = avg episode runtime x episodes watched.
create view public.user_stats
with (security_invoker = true) as
select
  l.user_id,
  round(sum(
    case when t.type = 'movie'
         then coalesce(t.runtime_minutes, 0)
         else coalesce(t.runtime_minutes, 0) * coalesce(l.episodes_watched, 0)
    end) / 60.0, 1)                                   as hours_watched,
  count(*) filter (where t.type = 'movie')            as movies_logged,
  count(*) filter (where t.type = 'series')           as series_logged
from public.watch_logs l
join public.titles t on t.id = l.title_id
group by l.user_id;

-- Genre breakdown for the dashboard donut and the persona engine
create function public.genre_breakdown(p_user uuid)
returns table (genre text, titles_count bigint, minutes bigint)
language sql
stable
security invoker
as $$
  select
    g as genre,
    count(*) as titles_count,
    sum(
      case when t.type = 'movie'
           then coalesce(t.runtime_minutes, 0)
           else coalesce(t.runtime_minutes, 0) * coalesce(l.episodes_watched, 0)
      end
    )::bigint as minutes
  from public.watch_logs l
  join public.titles t on t.id = l.title_id,
  unnest(t.genres) as g
  where l.user_id = p_user
  group by g
  order by titles_count desc;
$$;

-- Top 3 for a list: manually pinned picks first, then the owner's highest ratings
create function public.collection_top3(p_collection uuid)
returns table (title_id bigint, rating numeric)
language sql
stable
security invoker
as $$
  select ci.title_id, l.rating
  from public.collection_items ci
  join public.collections c on c.id = ci.collection_id
  left join public.watch_logs l
    on l.user_id = c.user_id and l.title_id = ci.title_id
  where ci.collection_id = p_collection
  order by (ci.top_pick_rank is null), ci.top_pick_rank, l.rating desc nulls last, ci.added_at
  limit 3;
$$;

-- Activity feed from people the signed-in user follows
create function public.get_friend_feed(p_limit integer default 30, p_before timestamptz default now())
returns table (
  log_id     uuid,
  user_id    uuid,
  username   text,
  avatar_url text,
  title_id   bigint,
  rating     numeric,
  review     text,
  created_at timestamptz
)
language sql
stable
security invoker
as $$
  select l.id, l.user_id, p.username, p.avatar_url, l.title_id, l.rating, l.review, l.created_at
  from public.follows f
  join public.watch_logs l on l.user_id = f.following_id
  join public.profiles p   on p.id = l.user_id
  where f.follower_id = (select auth.uid())
    and l.created_at < p_before
  order by l.created_at desc
  limit p_limit;
$$;

-- =====================================================================
-- Row Level Security
-- Profiles, logs and lists are readable by any signed-in user (public profiles).
-- Everyone can only write their own rows.
-- =====================================================================
alter table public.profiles         enable row level security;
alter table public.titles           enable row level security;
alter table public.watch_logs       enable row level security;
alter table public.collections      enable row level security;
alter table public.collection_items enable row level security;
alter table public.follows          enable row level security;
alter table public.comments         enable row level security;
alter table public.review_likes     enable row level security;
alter table public.reports          enable row level security;

-- profiles
create policy "profiles readable"   on public.profiles for select to authenticated using (true);
create policy "profiles update own" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- titles (shared cache: anyone signed in can read and add, nobody edits or deletes)
create policy "titles readable" on public.titles for select to authenticated using (true);
create policy "titles insert"   on public.titles for insert to authenticated with check (true);

-- watch_logs
create policy "logs readable"   on public.watch_logs for select to authenticated using (true);
create policy "logs insert own" on public.watch_logs for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "logs update own" on public.watch_logs for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "logs delete own" on public.watch_logs for delete to authenticated
  using (user_id = (select auth.uid()));

-- collections
create policy "collections readable"   on public.collections for select to authenticated using (true);
create policy "collections insert own" on public.collections for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "collections update own" on public.collections for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "collections delete own" on public.collections for delete to authenticated
  using (user_id = (select auth.uid()));

-- collection_items (allowed only if the parent list belongs to the user)
create policy "items readable" on public.collection_items for select to authenticated using (true);
create policy "items insert own" on public.collection_items for insert to authenticated
  with check (exists (select 1 from public.collections c
                      where c.id = collection_id and c.user_id = (select auth.uid())));
create policy "items update own" on public.collection_items for update to authenticated
  using (exists (select 1 from public.collections c
                 where c.id = collection_id and c.user_id = (select auth.uid())));
create policy "items delete own" on public.collection_items for delete to authenticated
  using (exists (select 1 from public.collections c
                 where c.id = collection_id and c.user_id = (select auth.uid())));

-- follows
create policy "follows readable"   on public.follows for select to authenticated using (true);
create policy "follows insert own" on public.follows for insert to authenticated
  with check (follower_id = (select auth.uid()));
create policy "follows delete own" on public.follows for delete to authenticated
  using (follower_id = (select auth.uid()));

-- comments
create policy "comments readable"   on public.comments for select to authenticated using (true);
create policy "comments insert own" on public.comments for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "comments delete own" on public.comments for delete to authenticated
  using (user_id = (select auth.uid()));

-- review likes
create policy "likes readable"   on public.review_likes for select to authenticated using (true);
create policy "likes insert own" on public.review_likes for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "likes delete own" on public.review_likes for delete to authenticated
  using (user_id = (select auth.uid()));

-- reports (write-only for users; you read them in the dashboard)
create policy "reports insert own" on public.reports for insert to authenticated
  with check (reporter_id = (select auth.uid()));
create policy "reports read own" on public.reports for select to authenticated
  using (reporter_id = (select auth.uid()));
