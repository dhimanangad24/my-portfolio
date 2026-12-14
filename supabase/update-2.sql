-- Portfolio update 2: looks, colours, graph settings, featured items and resume.
-- Run once in Supabase > SQL Editor > New query, after setup.sql. Safe to run again.
-- It only adds things. Your content stays as it is, except that the sample
-- placeholders you haven't changed yet get the new sample wording.

-- 1. New settings: which look shows, colours, graph defaults and the resume file
alter table public.settings add column if not exists look text not null default 'a';
alter table public.settings add column if not exists colors jsonb not null default '{"name":"frosted"}'::jsonb;
alter table public.settings add column if not exists graph jsonb not null default '{}'::jsonb;
alter table public.settings add column if not exists resume jsonb not null default '{}'::jsonb;
do $$ begin
  alter table public.settings add constraint settings_look_check check (look in ('a','b'));
exception when duplicate_object then null; end $$;

-- 2. Featured items
alter table public.nodes add column if not exists highlight boolean not null default false;

-- 3. Storage takes PDFs too (for the resume), up to 10 MB a file
update storage.buckets
set file_size_limit = 10485760,
    allowed_mime_types = array['image/webp','image/jpeg','image/png','image/gif','application/pdf']
where id = 'media';

-- 4. Sample wording, only where it is still the original sample text
update public.settings set contact_text = 'I reply to every message. The fastest way in is a DM on Instagram.'
where id = 1 and contact_text = 'I reply to every message. The fastest way in is LinkedIn.';
update public.settings set links = '[{"label":"DM on Instagram","url":"https://www.instagram.com/dhimanangad24/"},{"label":"LinkedIn","url":"https://www.linkedin.com/in/dhimanangad24"}]'::jsonb
where id = 1 and links = '[{"label":"LinkedIn","url":"https://www.linkedin.com/in/dhimanangad24"},{"label":"Instagram","url":"https://www.instagram.com/dhimanangad24/"},{"label":"Resume","url":""}]'::jsonb;
update public.settings set headline = 'I learn things by ==selling them first==.'
where id = 1 and headline = 'I learn things by selling them first.';
update public.nodes set highlight = true,
  summary = replace(summary, '168 paying customers', '==168 paying customers==')
where id = 'moonshine' and summary = 'A craft-honey brand that ran on “whatever comes our way”. I gave it a route, a funnel and 168 paying customers in six months.';

-- Done. Refresh the editor page and the new options show up.
