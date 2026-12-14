# Giftly

Private wishlists for family. Next.js 16 + Tailwind 4 + Motion + Supabase. Free tiers only.

## Setup (Dec 12 checklist)
1. Create a Supabase project. SQL Editor -> paste `supabase/schema.sql` -> Run.
   - Set up before "Other gifts" existed? Run only `supabase/002_extra_gifts.sql`.
   - Set up before the "new items" badge? Run `supabase/003_new_items.sql`.
   - Set up before want levels? Run `supabase/004_want_level.sql`.
   - Set up before "this or that" links? Run `supabase/005_alt_links.sql`.
2. Auth -> URL Configuration: Site URL = your Vercel URL (`http://localhost:3000` while developing). Add redirect URLs `http://localhost:3000/**` and `https://YOUR-APP.vercel.app/**`.
3. Auth -> Email Templates -> **Magic Link**: add the code so sign-in still works when the link opens in the wrong browser:
   ```html
   <p><a href="{{ .ConfirmationURL }}">Sign in</a></p>
   <p>Or enter this code: <b>{{ .Token }}</b></p>
   ```
4. Auth -> SMTP: connect Resend (or similar) before launch. Built-in sender allows only a few emails an hour.
5. `cp .env.example .env.local` and fill the two values (Project Settings -> API).
6. `npm install && npm run dev`

## Deploy (Dec 18)
Push to GitHub, import in Vercel, add the same two env vars, update Supabase Site URL + redirect URLs.
Add repo variable `SITE_URL` (Settings -> Variables) so `.github/workflows/keepalive.yml` pings `/api/health` every 3 days.

## Security test (Dec 17)
Claims must be empty for the owner and non-members, and visible to members. In the Supabase SQL Editor, impersonate each user (get UUIDs from Auth -> Users):
```sql
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', 'OWNER-UUID')::text, true);
select count(*) from public.claims;   -- must be 0, even though claims exist
rollback;
```
Repeat with a member's UUID (should see claims on that list) and a stranger's UUID (0 on lists, items, claims).
Then repeat for real: sign in as the owner in the app, open devtools -> Network, and confirm no `claims` request returns rows.

## Notes
- Hidden claims are enforced by RLS (`claims_read` excludes the list owner). The owner page also never queries claims.
- `list_members` has no insert policy; only `join_list(token)` can add members. The list owner opening their own link is a no-op.
- `/api/preview` needs sign-in and blocks private IPs (SSRF guard). Stores that block scrapers fall back to manual name/photo link.

## Install as an app
Giftly is an installable web app (PWA). On iPhone: Safari -> Share -> Add to Home Screen. On Android/Chrome: menu -> Install app. Desktop Chrome/Edge: install icon in the address bar.
