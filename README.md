# Angad Dhiman, portfolio

A graph of everything I've worked on, with a list underneath. The public site
lives at the root of this repo. The editor lives at `/edit/`.

## Editing (no code)

1. Open `/edit/` on the live site and sign in.
2. Pick anything on the left, change it, and it saves by itself.
3. Hidden items stay off the public site until you switch them on.

Only the owner's account can sign in. The database itself refuses changes from
anyone else, so the public key in `assets/js/config.js` is safe to publish.

## How it fits together

- **Hosting:** GitHub Pages, straight from the `main` branch. No build step.
  `vercel.json` stops Vercel from rebuilding this repo, so the old Vercel site
  stays as it was until you retire it.
- **Old site:** the previous Next.js version is kept on the `older-version` branch.
- **Content and sign-in:** Supabase. `supabase/setup.sql` creates the tables,
  the owner-only rules, the picture storage and the starting content.
- **Staying awake:** `.github/workflows/keep-awake.yml` pings Supabase once a
  day so the free project never pauses, and keeps its own schedule switched on.
- **Preview mode:** with `config.js` empty, the site runs on sample content and
  the editor saves in your browser only. Handy for trying things out.

## One-time setup

1. In Supabase, open SQL Editor, paste `supabase/setup.sql` with the owner's
   email in place of `OWNER_EMAIL_HERE`, and run it. If you set up before
   December 2026, also run `supabase/update-2.sql` once (looks, colours, graph
   settings, featured items and the resume PDF).
2. In Authentication > URL Configuration, set Site URL to the live address and
   add `<live address>/edit/` under Redirect URLs.
3. Put the Project URL and the publishable (or anon) key in `assets/js/config.js`.
   Never the secret or service-role key.
4. Optional: switch on Google under Authentication > Providers, then set
   `GOOGLE_SIGNIN = true` in `config.js`.
