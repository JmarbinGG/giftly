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
