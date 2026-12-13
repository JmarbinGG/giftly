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
