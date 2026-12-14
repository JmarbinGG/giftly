-- Family wishlist schema. Paste into Supabase -> SQL Editor -> Run. Safe to read top to bottom.

-- ───────── Tables ─────────
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  created_at timestamptz not null default now()
);

create table public.lists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  share_token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now()
);

create table public.list_members (
  list_id uuid not null references public.lists(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (list_id, user_id)
);

create table public.items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.lists(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  url text,
  image_url text,
  size text,
  price text,
  notes text,
  want smallint check (want between 1 and 3),
  alt_links jsonb not null default '[]'::jsonb check (jsonb_typeof(alt_links) = 'array' and jsonb_array_length(alt_links) <= 5),
  created_at timestamptz not null default now()
);

-- item_id as primary key = an item can only be claimed once.
create table public.claims (
  item_id uuid primary key references public.items(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  purchased boolean not null default false,
  created_at timestamptz not null default now()
);

create index on public.items (list_id);
create index on public.list_members (user_id);

-- ───────── Helper functions (security definer = no recursive policy errors) ─────────
create function public.is_list_owner(p_list uuid) returns boolean
language sql security definer stable set search_path = '' as $$
  select exists (select 1 from public.lists where id = p_list and owner_id = auth.uid())
$$;

create function public.is_list_member(p_list uuid) returns boolean
language sql security definer stable set search_path = '' as $$
  select exists (select 1 from public.list_members where list_id = p_list and user_id = auth.uid())
$$;

create function public.item_list_id(p_item uuid) returns uuid
language sql security definer stable set search_path = '' as $$
  select list_id from public.items where id = p_item
$$;

-- true if p_user owns / joined a list that I own / joined (so we may read their name)
create function public.shares_list_with(p_user uuid) returns boolean
language sql security definer stable set search_path = '' as $$
  select exists (
    select 1 from public.lists l join public.list_members m on m.list_id = l.id
      where l.owner_id = auth.uid() and m.user_id = p_user
    union all
    select 1 from public.list_members a join public.list_members b on a.list_id = b.list_id
      where a.user_id = auth.uid() and b.user_id = p_user
    union all
    select 1 from public.list_members m join public.lists l on l.id = m.list_id
      where m.user_id = auth.uid() and l.owner_id = p_user
  )
$$;

-- Joining only works if you know the token.
create function public.join_list(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_list public.lists%rowtype;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into v_list from public.lists where share_token = p_token;
  if not found then raise exception 'invalid link'; end if;
  if v_list.owner_id <> auth.uid() then
    insert into public.list_members (list_id, user_id) values (v_list.id, auth.uid())
    on conflict do nothing;
  end if;
  return v_list.id;
end $$;

-- Auto-create a profile row on sign-up.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

insert into public.profiles (id) select id from auth.users on conflict do nothing;

revoke execute on all functions in schema public from public, anon;
grant execute on function public.is_list_owner, public.is_list_member, public.item_list_id,
  public.shares_list_with, public.join_list to authenticated;

-- ───────── Privileges ─────────
revoke all on all tables in schema public from anon;
-- New Supabase projects don't auto-grant table access, so grant it explicitly (RLS still decides which rows).
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles, public.lists, public.items, public.claims to authenticated;
grant select, delete on public.list_members to authenticated;  -- joining goes through join_list() only
revoke update on public.claims from authenticated;
grant update (purchased) on public.claims to authenticated;  -- claimers may only flip "purchased"

-- ───────── Row-level security ─────────
alter table public.profiles enable row level security;
alter table public.lists enable row level security;
alter table public.list_members enable row level security;
alter table public.items enable row level security;
alter table public.claims enable row level security;

-- profiles: my own, plus people I share a list with
create policy profiles_read on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_list_with(id));
create policy profiles_insert on public.profiles for insert to authenticated
  with check (id = auth.uid());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- lists: owner and joined members read; only owner writes
create policy lists_read on public.lists for select to authenticated
  using (owner_id = auth.uid() or public.is_list_member(id));
create policy lists_insert on public.lists for insert to authenticated
  with check (owner_id = auth.uid());
create policy lists_update on public.lists for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy lists_delete on public.lists for delete to authenticated
  using (owner_id = auth.uid());

-- list_members: no insert policy on purpose (join_list() is the only way in)
create policy members_read on public.list_members for select to authenticated
  using (user_id = auth.uid() or public.is_list_owner(list_id));
create policy members_delete on public.list_members for delete to authenticated
  using (user_id = auth.uid() or public.is_list_owner(list_id));

-- items: owner and members read; only owner writes
create policy items_read on public.items for select to authenticated
  using (public.is_list_owner(list_id) or public.is_list_member(list_id));
create policy items_insert on public.items for insert to authenticated
  with check (public.is_list_owner(list_id));
create policy items_update on public.items for update to authenticated
  using (public.is_list_owner(list_id)) with check (public.is_list_owner(list_id));
create policy items_delete on public.items for delete to authenticated
  using (public.is_list_owner(list_id));

-- claims: THE SURPRISE RULE. The list owner matches no policy, so every query returns zero rows.
create policy claims_read on public.claims for select to authenticated
  using (public.is_list_member(public.item_list_id(item_id))
         and not public.is_list_owner(public.item_list_id(item_id)));
create policy claims_insert on public.claims for insert to authenticated
  with check (user_id = auth.uid()
              and public.is_list_member(public.item_list_id(item_id))
              and not public.is_list_owner(public.item_list_id(item_id)));
create policy claims_update on public.claims for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy claims_delete on public.claims for delete to authenticated
  using (user_id = auth.uid());

-- "Other gifts": things you got someone that aren't on their wishlist.
-- Run once in Supabase -> SQL Editor. Same surprise rule as claims: the list owner sees nothing.

create table if not exists public.extra_gifts (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.lists(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  purchased boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists extra_gifts_list_id_idx on public.extra_gifts (list_id);

revoke all on public.extra_gifts from anon, authenticated;
grant select, insert, delete on public.extra_gifts to authenticated;
grant update (purchased) on public.extra_gifts to authenticated;

alter table public.extra_gifts enable row level security;

drop policy if exists extras_read on public.extra_gifts;
create policy extras_read on public.extra_gifts for select to authenticated
  using (public.is_list_member(list_id) and not public.is_list_owner(list_id));
drop policy if exists extras_insert on public.extra_gifts;
create policy extras_insert on public.extra_gifts for insert to authenticated
  with check (user_id = auth.uid()
              and public.is_list_member(list_id)
              and not public.is_list_owner(list_id));
drop policy if exists extras_update on public.extra_gifts;
create policy extras_update on public.extra_gifts for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists extras_delete on public.extra_gifts;
create policy extras_delete on public.extra_gifts for delete to authenticated
  using (user_id = auth.uid());

-- "2 new items" badge: remember when each member last opened a list.
-- Run once in Supabase -> SQL Editor.

alter table public.list_members add column if not exists seen_at timestamptz not null default now();

-- Members can only stamp their own row, with the database's clock.
create or replace function public.mark_seen(p_list uuid) returns void
language sql security definer set search_path = '' as $$
  update public.list_members set seen_at = now() where list_id = p_list and user_id = auth.uid()
$$;

revoke execute on function public.mark_seen(uuid) from public, anon;
grant execute on function public.mark_seen(uuid) to authenticated;
