-- "This OR that": extra links for the same item. Gifters buy any one of them.
-- Run once in Supabase -> SQL Editor, BEFORE deploying the code that uses it.

alter table public.items add column if not exists alt_links jsonb not null default '[]'::jsonb
  check (jsonb_typeof(alt_links) = 'array' and jsonb_array_length(alt_links) <= 5);
