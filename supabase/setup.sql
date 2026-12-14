-- Portfolio setup for Supabase. Run once in Supabase > SQL Editor > New query.
-- Safe to run again: it skips what already exists.
--
-- BEFORE RUNNING: replace OWNER_EMAIL_HERE below with the one email address
-- that may sign in and edit. Nobody else can create an account or change anything.

-- 1. Who owns the site (kept in a private schema the public API cannot see)
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.owner (email text primary key);
insert into private.owner (email) values (lower('OWNER_EMAIL_HERE')) on conflict do nothing;
alter table private.owner enable row level security; -- only the owner checks below read it

create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from private.owner o
    where o.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
revoke all on function public.is_owner() from public;
grant execute on function public.is_owner() to anon, authenticated;

-- 2. Nobody but the owner can even create an account
create or replace function private.only_owner_signs_up()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from private.owner o where o.email = lower(coalesce(new.email, ''))) then
    raise exception 'Sign-ups are closed';
  end if;
  return new;
end;
$$;
drop trigger if exists only_owner_signs_up on auth.users;
create trigger only_owner_signs_up before insert on auth.users
  for each row execute function private.only_owner_signs_up();

-- 3. Content tables
create table if not exists public.settings (
  id int primary key default 1 check (id = 1),
  name text not null default '',
  headline text not null default '',
  intro text not null default '',
  location text not null default '',
  status text not null default '',
  contact_title text not null default '',
  contact_text text not null default '',
  links jsonb not null default '[]'::jsonb,
  look text not null default 'a' check (look in ('a','b')),
  colors jsonb not null default '{"name":"frosted"}'::jsonb,
  graph jsonb not null default '{}'::jsonb,
  resume jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.nodes (
  id text primary key check (id ~ '^[a-z0-9-]{1,64}$'),
  title text not null default '',
  kind text not null default 'project' check (kind in ('me','work','project','writing','making','skill')),
  cluster text not null default 'build' check (cluster in ('sell','build','make')),
  role text not null default '',
  timeframe text not null default '',
  summary text not null default '',
  story text not null default '',
  tags text[] not null default '{}',
  links jsonb not null default '[]'::jsonb,
  images text[] not null default '{}',
  public boolean not null default false,
  highlight boolean not null default false,
  sort int not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.edges (
  a text not null references public.nodes(id) on delete cascade,
  b text not null references public.nodes(id) on delete cascade,
  primary key (a, b),
  check (a collate "C" < b collate "C")
);

create or replace function private.touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end; $$;
drop trigger if exists touch on public.nodes;
create trigger touch before update on public.nodes for each row execute function private.touch();
drop trigger if exists touch on public.settings;
create trigger touch before update on public.settings for each row execute function private.touch();

-- 4. Rules: everyone can read what is public; only the owner can write
alter table public.settings enable row level security;
alter table public.nodes enable row level security;
alter table public.edges enable row level security;

grant usage on schema public to anon, authenticated;
grant select on public.settings, public.nodes, public.edges to anon, authenticated;
grant insert, update, delete on public.settings, public.nodes, public.edges to authenticated;

drop policy if exists "read settings" on public.settings;
create policy "read settings" on public.settings for select using (true);
drop policy if exists "owner writes settings" on public.settings;
create policy "owner writes settings" on public.settings for all to authenticated
  using (public.is_owner()) with check (public.is_owner());

drop policy if exists "read public nodes" on public.nodes;
create policy "read public nodes" on public.nodes for select using (public or public.is_owner());
drop policy if exists "owner writes nodes" on public.nodes;
create policy "owner writes nodes" on public.nodes for all to authenticated
  using (public.is_owner()) with check (public.is_owner());

drop policy if exists "read public edges" on public.edges;
create policy "read public edges" on public.edges for select using (
  public.is_owner() or (
    exists (select 1 from public.nodes n where n.id = a and n.public)
    and exists (select 1 from public.nodes n where n.id = b and n.public)
  )
);
drop policy if exists "owner writes edges" on public.edges;
create policy "owner writes edges" on public.edges for all to authenticated
  using (public.is_owner()) with check (public.is_owner());

-- 5. Picture storage: anyone can view, only the owner can add or remove
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 10485760, array['image/webp','image/jpeg','image/png','image/gif','application/pdf'])
on conflict (id) do nothing;

drop policy if exists "owner reads media" on storage.objects;
create policy "owner reads media" on storage.objects for select to authenticated
  using (bucket_id = 'media' and public.is_owner());
drop policy if exists "owner adds media" on storage.objects;
create policy "owner adds media" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and public.is_owner());
drop policy if exists "owner changes media" on storage.objects;
create policy "owner changes media" on storage.objects for update to authenticated
  using (bucket_id = 'media' and public.is_owner());
drop policy if exists "owner removes media" on storage.objects;
create policy "owner removes media" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and public.is_owner());

-- 6. Starting content (only added if missing, so re-running never overwrites your edits)
insert into public.settings (id, name, headline, intro, location, status, contact_title, contact_text, links, look, colors, graph, resume) values (1, 'Angad Dhiman', 'I learn things by ==selling them first==.', 'Field sales, honey, cold email, event logistics, essays at 2 a.m. This is the whole map: the work, the side builds, the stories, and the threads between them.', 'Pune, India', 'Open to new work in 2027', 'Got something worth selling?', 'I reply to every message. The fastest way in is a DM on Instagram.', '[{"label":"DM on Instagram","url":"https://www.instagram.com/dhimanangad24/"},{"label":"LinkedIn","url":"https://www.linkedin.com/in/dhimanangad24"}]'::jsonb, 'a', '{"name":"frosted"}'::jsonb, '{}'::jsonb, '{"url":"","name":"","size":0,"updated":"","show":true,"label":"Resume"}'::jsonb) on conflict (id) do nothing;
insert into public.nodes (id, title, kind, cluster, role, timeframe, summary, story, tags, links, images, public, highlight, sort) values ('me', 'Angad Dhiman', 'me', 'sell', '', '', '', '', array[]::text[], '[]'::jsonb, array[]::text[], true, false, 0) on conflict (id) do nothing;
insert into public.nodes (id, title, kind, cluster, role, timeframe, summary, story, tags, links, images, public, highlight, sort) values ('moonshine', 'Moonshine Honey Project', 'work', 'sell', 'Founder''s office · sales and operations', '2025 – 2026', 'A craft-honey brand that ran on “whatever comes our way”. I gave it a route, a funnel and ==168 paying customers== in six months.', 'The brief was one line: handle the whole brand.

So I drove samples to Goa and closed the owner across the counter. Then Pune, Bangalore, Mumbai. Honey sells in a chef''s hand, not in a DM.

- 168 B2B customers billed, about 10.2 tonnes moved
- Courier costs cut from ₹1.1L to ₹60k a month
- An FSSAI manufacturing licence, from facility hunt to filing

When a supplier sent 750 g jars instead of 500 g, I ran the numbers before reacting. Keeping them was worth ₹2.25L.', array['B2B','Field sales','Food & beverage']::text[], '[{"label":"Case study","url":""}]'::jsonb, array[]::text[], true, true, 1) on conflict (id) do nothing;
insert into public.nodes (id, title, kind, cluster, role, timeframe, summary, story, tags, links, images, public, highlight, sort) values ('impact-engine', 'The Impact Engine', 'work', 'sell', 'First business development hire', '2025', 'Arrived to no playbook. Left one behind that the next hire still runs on.', 'There was no tracker, no list and no process. Just a mandate: get meetings.

I built ideal customer profiles across F&B, D2C and hospitality, a tool stack a non-technical founder could run, and a daily rhythm written down as an SOP.

The deliverable wasn''t a pipeline. It was a process that outlived me.', array['Outbound','Apollo','Playbooks']::text[], '[]'::jsonb, array[]::text[], true, false, 2) on conflict (id) do nothing;
insert into public.nodes (id, title, kind, cluster, role, timeframe, summary, story, tags, links, images, public, highlight, sort) values ('yelloskye', 'YelloSKYE', 'work', 'make', 'Business development and content', '2024 – 2025', 'A drone startup that needed a voice. I wrote its systems, and the job description for whoever came next.', 'Social media SOPs, an influencer plan, a seat at industry events, and the hiring brief for a full-time social lead.

The most useful thing I made there wasn''t a post. It was the way posts get made.', array['Content','Drones','SOPs']::text[], '[]'::jsonb, array[]::text[], true, false, 3) on conflict (id) do nothing;
insert into public.nodes (id, title, kind, cluster, role, timeframe, summary, story, tags, links, images, public, highlight, sort) values ('dhiman-industries', 'Dhiman Industries', 'work', 'build', 'Operations and purchasing · apprenticeship', '2024', 'The family factory, from the shop floor up: vendors, machines, and the art of the hard bargain.', 'Placeholder story. What the floor taught you that a classroom couldn''t.', array['Manufacturing','Purchasing']::text[], '[]'::jsonb, array[]::text[], true, false, 4) on conflict (id) do nothing;
insert into public.nodes (id, title, kind, cluster, role, timeframe, summary, story, tags, links, images, public, highlight, sort) values ('karo-4', 'Karo 4', 'project', 'build', 'Logistics and sponsorship', '2024', 'A hundred strangers, twenty cars, one city. Workshops across Pune and ₹1.7L raised from six sponsors.', 'Selling an idea nobody has seen before is its own sport. Karo put 100 people into 20 cars and moved them between latte art, zine-making and storytelling across the city.

I ran the logistics and brought in six sponsors. When people arrived late, we hand-delivered their goody bags anyway.', array['Events','Sponsorship']::text[], '[]'::jsonb, array[]::text[], true, false, 1) on conflict (id) do nothing;
insert into public.nodes (id, title, kind, cluster, role, timeframe, summary, story, tags, links, images, public, highlight, sort) values ('fruitbox', 'Kickstart to Fruitbox', 'project', 'sell', 'Founder', '2023', '₹10,000 turned into ₹40,000 in three weeks. Nimbu paani, brownies, then a fruit-box business.', 'Placeholder story. The first time selling stopped being theory.', array['Street sales','D2C']::text[], '[]'::jsonb, array[]::text[], true, false, 2) on conflict (id) do nothing;
insert into public.nodes (id, title, kind, cluster, role, timeframe, summary, story, tags, links, images, public, highlight, sort) values ('murder-mystery', 'Murder Mystery funnel', 'project', 'build', 'Growth and automation', '2023 – 2024', 'A ticketed event sold almost entirely on WhatsApp, with landing pages and automations doing the follow-up.', 'Placeholder story. Brevo, IFTTT, and a funnel from first message to seat.', array['Automation','WhatsApp']::text[], '[]'::jsonb, array[]::text[], true, false, 3) on conflict (id) do nothing;
insert into public.nodes (id, title, kind, cluster, role, timeframe, summary, story, tags, links, images, public, highlight, sort) values ('momentum', 'Momentum', 'project', 'build', 'Product', '2024', 'A productivity product designed in 17 days, from research to a co-working go-to-market pitch.', 'Placeholder story.', array['Product']::text[], '[]'::jsonb, array[]::text[], true, false, 4) on conflict (id) do nothing;
insert into public.nodes (id, title, kind, cluster, role, timeframe, summary, story, tags, links, images, public, highlight, sort) values ('stahl', 'Stahl gifting playbook', 'project', 'sell', 'Retail and B2B', '2024 – 2025', 'An experiential store concept for a premium cookware brand, then a corporate-gifting playbook to sell through HR.', 'Placeholder story.', array['Retail','Corporate gifting']::text[], '[]'::jsonb, array[]::text[], true, false, 5) on conflict (id) do nothing;
insert into public.nodes (id, title, kind, cluster, role, timeframe, summary, story, tags, links, images, public, highlight, sort) values ('blaze', 'Blaze Hackathon', 'project', 'build', '1st runner-up', '2024', 'Two days, one product, one go-to-market plan. Second place at FLAME.', 'Placeholder story.', array['Competition']::text[], '[]'::jsonb, array[]::text[], true, false, 6) on conflict (id) do nothing;
insert into public.nodes (id, title, kind, cluster, role, timeframe, summary, story, tags, links, images, public, highlight, sort) values ('weight-of-a-soul', 'The Weight of a Soul', 'writing', 'make', 'Essay', '2025', 'A 1907 experiment claimed the soul weighs 21 grams. I found my own answer somewhere else.', '', array['Essay']::text[], '[{"label":"Read on Medium","url":"https://medium.com/@dhimanangad24/the-weight-of-a-soul-02cebe72e7dc"}]'::jsonb, array[]::text[], true, false, 1) on conflict (id) do nothing;
insert into public.nodes (id, title, kind, cluster, role, timeframe, summary, story, tags, links, images, public, highlight, sort) values ('clarity', 'Clarity in the chaos of ambition', 'writing', 'make', 'Essay', '2025', 'Chasing the life I want while living the one I''m expected to. A note to the version of me at the end of the road.', '', array['Essay']::text[], '[{"label":"Read the essay","url":"https://letsenterprise.in/how-can-i-find-clarity-in-the-chaos-of-ambition/"}]'::jsonb, array[]::text[], true, false, 2) on conflict (id) do nothing;
insert into public.nodes (id, title, kind, cluster, role, timeframe, summary, story, tags, links, images, public, highlight, sort) values ('stillness', 'A Strange Stillness', 'writing', 'make', 'Essay', '2024', 'My first solo trip. I waited for the rush. It never came, and something better did.', '', array['Travel','Essay']::text[], '[{"label":"Read on Medium","url":"https://medium.com/@dhimanangad24/a-strange-stillness-ea38e3140e45"}]'::jsonb, array[]::text[], true, false, 3) on conflict (id) do nothing;
insert into public.nodes (id, title, kind, cluster, role, timeframe, summary, story, tags, links, images, public, highlight, sort) values ('music', 'Music and stage', 'making', 'make', 'Guitar, vocals, acting', 'Ongoing', 'Trained at Trinity College London. Still the thing I do when nobody is paying.', 'Placeholder story. Covers, recordings, the stage.', array['Guitar','Vocals']::text[], '[{"label":"Watch","url":""}]'::jsonb, array[]::text[], true, false, 4) on conflict (id) do nothing;
insert into public.nodes (id, title, kind, cluster, role, timeframe, summary, story, tags, links, images, public, highlight, sort) values ('next', 'Next chapter', 'project', 'build', 'Hidden draft', '2027', 'A node you are still writing. Hidden nodes stay off the public site.', '', array[]::text[], '[]'::jsonb, array[]::text[], false, false, 9) on conflict (id) do nothing;
insert into public.nodes (id, title, kind, cluster, role, timeframe, summary, story, tags, links, images, public, highlight, sort) values ('s-field', 'Field sales', 'skill', 'sell', '', '', 'Closing in person, from street stalls to chef tastings.', '', array[]::text[], '[]'::jsonb, array[]::text[], true, false, 16) on conflict (id) do nothing;
insert into public.nodes (id, title, kind, cluster, role, timeframe, summary, story, tags, links, images, public, highlight, sort) values ('s-outbound', 'Outbound systems', 'skill', 'sell', '', '', 'Lists, sequences and trackers that run without me.', '', array[]::text[], '[]'::jsonb, array[]::text[], true, false, 17) on conflict (id) do nothing;
insert into public.nodes (id, title, kind, cluster, role, timeframe, summary, story, tags, links, images, public, highlight, sort) values ('s-numbers', 'Unit economics', 'skill', 'build', '', '', 'Every escalation comes with the math attached.', '', array[]::text[], '[]'::jsonb, array[]::text[], true, false, 18) on conflict (id) do nothing;
insert into public.nodes (id, title, kind, cluster, role, timeframe, summary, story, tags, links, images, public, highlight, sort) values ('s-ops', 'Operations', 'skill', 'build', '', '', 'Logistics, vendors, SOPs.', '', array[]::text[], '[]'::jsonb, array[]::text[], true, false, 19) on conflict (id) do nothing;
insert into public.nodes (id, title, kind, cluster, role, timeframe, summary, story, tags, links, images, public, highlight, sort) values ('s-story', 'Storytelling', 'skill', 'make', '', '', 'The thread through essays, content and pitches.', '', array[]::text[], '[]'::jsonb, array[]::text[], true, false, 20) on conflict (id) do nothing;
insert into public.edges (a, b) values ('me', 'moonshine') on conflict do nothing;
insert into public.edges (a, b) values ('impact-engine', 'me') on conflict do nothing;
insert into public.edges (a, b) values ('me', 'yelloskye') on conflict do nothing;
insert into public.edges (a, b) values ('dhiman-industries', 'me') on conflict do nothing;
insert into public.edges (a, b) values ('karo-4', 'me') on conflict do nothing;
insert into public.edges (a, b) values ('fruitbox', 'me') on conflict do nothing;
insert into public.edges (a, b) values ('me', 'weight-of-a-soul') on conflict do nothing;
insert into public.edges (a, b) values ('me', 'music') on conflict do nothing;
insert into public.edges (a, b) values ('me', 'next') on conflict do nothing;
insert into public.edges (a, b) values ('moonshine', 's-field') on conflict do nothing;
insert into public.edges (a, b) values ('moonshine', 's-numbers') on conflict do nothing;
insert into public.edges (a, b) values ('moonshine', 's-ops') on conflict do nothing;
insert into public.edges (a, b) values ('impact-engine', 's-outbound') on conflict do nothing;
insert into public.edges (a, b) values ('s-story', 'yelloskye') on conflict do nothing;
insert into public.edges (a, b) values ('s-outbound', 'yelloskye') on conflict do nothing;
insert into public.edges (a, b) values ('dhiman-industries', 's-ops') on conflict do nothing;
insert into public.edges (a, b) values ('dhiman-industries', 's-numbers') on conflict do nothing;
insert into public.edges (a, b) values ('karo-4', 's-ops') on conflict do nothing;
insert into public.edges (a, b) values ('karo-4', 's-field') on conflict do nothing;
insert into public.edges (a, b) values ('fruitbox', 's-field') on conflict do nothing;
insert into public.edges (a, b) values ('fruitbox', 'stahl') on conflict do nothing;
insert into public.edges (a, b) values ('murder-mystery', 's-outbound') on conflict do nothing;
insert into public.edges (a, b) values ('karo-4', 'murder-mystery') on conflict do nothing;
insert into public.edges (a, b) values ('blaze', 'momentum') on conflict do nothing;
insert into public.edges (a, b) values ('momentum', 's-numbers') on conflict do nothing;
insert into public.edges (a, b) values ('s-field', 'stahl') on conflict do nothing;
insert into public.edges (a, b) values ('blaze', 's-story') on conflict do nothing;
insert into public.edges (a, b) values ('s-story', 'weight-of-a-soul') on conflict do nothing;
insert into public.edges (a, b) values ('clarity', 's-story') on conflict do nothing;
insert into public.edges (a, b) values ('s-story', 'stillness') on conflict do nothing;
insert into public.edges (a, b) values ('clarity', 'stillness') on conflict do nothing;
insert into public.edges (a, b) values ('music', 's-story') on conflict do nothing;
insert into public.edges (a, b) values ('clarity', 'weight-of-a-soul') on conflict do nothing;
