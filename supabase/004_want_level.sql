-- "How much I want it": 1 = nice to have, 2 = really want, 3 = most wanted. Null = not rated.
-- Run once in Supabase -> SQL Editor. Run it BEFORE deploying the code that uses it.

alter table public.items add column if not exists want smallint check (want between 1 and 3);
