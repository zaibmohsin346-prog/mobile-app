-- BuildLink: complete database setup. Paste all of this into Supabase → SQL Editor and click Run.

-- ===== 20261220000000_init.sql =====
-- BuildLink schema: profiles, contractor verification, projects, quotes, chat,
-- escrow milestones (Stripe) and disputes. Row level security on every table.

create extension if not exists pgcrypto;

-- ---------- Profiles ----------
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  role text not null default 'client' check (role in ('client', 'contractor', 'admin')),
  name text not null default '',
  mobile text not null default '',
  company text,
  licence text,
  trades text[] not null default '{}',
  areas text[] not null default '{}',
  work_photos text[] not null default '{}',
  stripe_account_id text,
  payouts_enabled boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

-- Nobody can make themselves an admin, or set their own Stripe fields, from the app.
create or replace function public.guard_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- No signed-in user means the SQL editor or a server key: trusted.
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.role = 'admin' then new.role := 'client'; end if;
    new.stripe_account_id := null; new.payouts_enabled := false;
  else
    if new.role = 'admin' or old.role = 'admin' then new.role := old.role; end if;
    new.stripe_account_id := old.stripe_account_id; new.payouts_enabled := old.payouts_enabled;
  end if;
  return new;
end $$;
create trigger profiles_guard before insert or update on public.profiles
  for each row execute function public.guard_profile();

alter table public.profiles enable row level security;
create policy "profiles readable by signed-in users" on public.profiles for select to authenticated using (true);
create policy "insert own profile" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "update own profile" on public.profiles for update to authenticated using (id = auth.uid() or public.is_admin());

-- ---------- Contractor verification ----------
create table public.verifications (
  contractor_id uuid primary key references public.profiles on delete cascade,
  company text not null,
  licence text not null,
  mobile text not null,
  trades text[] not null default '{}',
  areas text[] not null default '{}',
  docs jsonb not null default '{}',       -- {licence: path, eid: path, insurance: path} in the private bucket
  status text not null default 'pending' check (status in ('pending', 'verified', 'rejected')),
  note text,
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles
);

-- A contractor's own edit always goes back to review; only admins set the outcome.
create or replace function public.guard_verification() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() and new.contractor_id <> auth.uid() then
    new.reviewed_at := now(); new.reviewed_by := auth.uid();
    return new;
  end if;
  new.status := 'pending'; new.note := null; new.reviewed_at := null; new.reviewed_by := null;
  new.submitted_at := now();
  return new;
end $$;
create trigger verifications_guard before insert or update on public.verifications
  for each row execute function public.guard_verification();

create or replace function public.is_verified(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from verifications where contractor_id = uid and status = 'verified');
$$;

alter table public.verifications enable row level security;
create policy "own or admin reads verification" on public.verifications for select to authenticated
  using (contractor_id = auth.uid() or public.is_admin());
create policy "contractor submits own" on public.verifications for insert to authenticated
  with check (contractor_id = auth.uid());
create policy "contractor or admin updates" on public.verifications for update to authenticated
  using (contractor_id = auth.uid() or public.is_admin());

-- ---------- Projects ----------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles on delete cascade,
  title text not null check (length(title) between 5 and 120),
  service text not null,
  area text not null,
  prop_type text not null,
  budget numeric(12, 2) not null check (budget >= 100),
  days int not null check (days > 0),
  permit text,
  design boolean not null default false,
  description text not null check (length(description) >= 20),
  photos text[] not null default '{}',
  status text not null default 'open' check (status in ('open', 'closed', 'awarded', 'done')),
  awarded_quote uuid,
  awarded_to uuid references public.profiles,
  award_price numeric(12, 2),
  stage int not null default 0 check (stage between 0 and 4),
  dispute_open boolean not null default false,
  created_at timestamptz not null default now(),
  awarded_at timestamptz
);
create index on public.projects (status, created_at desc);
create index on public.projects (owner_id);
create index on public.projects (awarded_to);

alter table public.projects enable row level security;
create policy "clients post projects" on public.projects for insert to authenticated
  with check (owner_id = auth.uid() and status = 'open' and awarded_to is null);
-- Changes after posting go through the functions below.

-- ---------- Quotes ----------
create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects on delete cascade,
  contractor_id uuid not null references public.profiles on delete cascade,
  price numeric(12, 2) not null check (price >= 100),
  days int not null check (days > 0),
  warranty text not null,
  start_note text,
  note text not null check (length(note) >= 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, contractor_id)
);
alter table public.quotes enable row level security;
-- Helpers used by policies (security definer, so policies never recurse into each other).
create or replace function public.owns_project(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$ select exists (select 1 from projects where id = pid and owner_id = auth.uid()); $$;
create or replace function public.party_to(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$ select exists (select 1 from projects where id = pid and (owner_id = auth.uid() or awarded_to = auth.uid())); $$;
create or replace function public.project_open(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$ select exists (select 1 from projects where id = pid and status = 'open' and owner_id <> auth.uid()); $$;
create or replace function public.has_quoted(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$ select exists (select 1 from quotes where project_id = pid and contractor_id = auth.uid()); $$;


create policy "quote visible to its contractor, the client and admins" on public.quotes for select to authenticated
  using (contractor_id = auth.uid() or public.is_admin()
         or public.owns_project(project_id));
create policy "verified contractors quote on open jobs" on public.quotes for insert to authenticated
  with check (contractor_id = auth.uid() and public.is_verified(auth.uid())
              and public.project_open(project_id));
create policy "contractors update their quote while open" on public.quotes for update to authenticated
  using (contractor_id = auth.uid() and public.project_open(project_id));

create policy "see open jobs and your own" on public.projects for select to authenticated
  using (status = 'open' or owner_id = auth.uid() or awarded_to = auth.uid() or public.is_admin()
         or public.has_quoted(id));

-- ---------- Chat (one thread per project and contractor) ----------
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects on delete cascade,
  contractor_id uuid not null references public.profiles on delete cascade,
  sender_id uuid not null references public.profiles on delete cascade,
  body text not null check (length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index on public.messages (project_id, contractor_id, created_at);
alter table public.messages enable row level security;
create policy "thread members read" on public.messages for select to authenticated
  using (contractor_id = auth.uid() or public.is_admin()
         or public.owns_project(project_id));
create policy "thread members write" on public.messages for insert to authenticated
  with check (sender_id = auth.uid() and (
    (contractor_id = auth.uid() and public.has_quoted(project_id))
    or public.owns_project(project_id)));

-- ---------- Escrow milestones ----------
create table public.milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects on delete cascade,
  idx int not null,
  title text not null,
  pct int not null,
  amount numeric(12, 2) not null,
  unlock_stage int not null,
  status text not null default 'unfunded' check (status in ('unfunded', 'processing', 'funded', 'released', 'refunded')),
  payment_intent text,
  charge_id text,
  transfer_id text,
  refund_id text,
  funded_at timestamptz,
  released_at timestamptz,
  unique (project_id, idx)
);
alter table public.milestones enable row level security;
create policy "parties read milestones" on public.milestones for select to authenticated
  using (public.is_admin() or public.party_to(project_id));
-- Writes only from Edge Functions (service role) and the functions below.

-- ---------- Disputes ----------
create table public.disputes (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects on delete cascade,
  raised_by uuid not null references public.profiles,
  side text not null check (side in ('client', 'contractor')),
  reason text not null check (length(reason) >= 15),
  held numeric(12, 2) not null default 0,
  status text not null default 'open' check (status in ('open', 'resolved')),
  resolution text check (resolution in ('refund', 'rework', 'release')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
alter table public.disputes enable row level security;
create policy "parties and admins read disputes" on public.disputes for select to authenticated
  using (public.is_admin() or public.party_to(project_id));

-- ---------- Actions (checked server-side) ----------
create or replace function public.close_project(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update projects set status = 'closed' where id = p_id and owner_id = auth.uid() and status = 'open';
  if not found then raise exception 'Only the client can close an open project'; end if;
end $$;

create or replace function public.award_quote(q_id uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare q quotes; p projects; a numeric; b numeric;
begin
  select * into q from quotes where id = q_id;
  select * into p from projects where id = q.project_id for update;
  if p.owner_id is distinct from auth.uid() then raise exception 'Only the client can award this project'; end if;
  if p.status <> 'open' then raise exception 'This project is no longer open'; end if;
  update projects set status = 'awarded', awarded_quote = q.id, awarded_to = q.contractor_id, award_price = q.price,
    stage = 0, awarded_at = now() where id = p.id;
  a := round(q.price * 0.30, 2); b := round(q.price * 0.40, 2);
  insert into milestones (project_id, idx, title, pct, amount, unlock_stage) values
    (p.id, 0, 'Mobilisation', 30, a, 1),
    (p.id, 1, 'Work in progress', 40, b, 3),
    (p.id, 2, 'Handover', 30, q.price - a - b, 4);
  return p.id;
end $$;

create or replace function public.advance_stage(p_id uuid) returns int
language plpgsql security definer set search_path = public as $$
declare s int;
begin
  update projects set stage = least(stage + 1, 4)
    where id = p_id and awarded_to = auth.uid() and status = 'awarded' and not dispute_open
    returning stage into s;
  if s is null then raise exception 'Only the awarded contractor can move the stage, and not during a dispute'; end if;
  return s;
end $$;

create or replace function public.raise_dispute(p_id uuid, p_reason text) returns uuid
language plpgsql security definer set search_path = public as $$
declare p projects; d uuid; h numeric;
begin
  select * into p from projects where id = p_id for update;
  if p.status <> 'awarded' or auth.uid() is null or (auth.uid() is distinct from p.owner_id and auth.uid() is distinct from p.awarded_to) then
    raise exception 'Only the client or contractor on an active job can raise a dispute';
  end if;
  if p.dispute_open then raise exception 'A dispute is already open'; end if;
  select coalesce(sum(amount), 0) into h from milestones where project_id = p_id and status = 'funded';
  insert into disputes (project_id, raised_by, side, reason, held)
    values (p_id, auth.uid(), case when auth.uid() = p.owner_id then 'client' else 'contractor' end, p_reason, h)
    returning id into d;
  update projects set dispute_open = true where id = p_id;
  return d;
end $$;

create or replace function public.review_verification(c_id uuid, p_status text, p_note text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  if p_status not in ('verified', 'rejected') then raise exception 'Bad status'; end if;
  update verifications set status = p_status, note = p_note where contractor_id = c_id;
end $$;

-- ---------- Storage ----------
insert into storage.buckets (id, name, public) values
  ('project-photos', 'project-photos', false),
  ('work-photos', 'work-photos', false),
  ('verification-docs', 'verification-docs', false)
on conflict do nothing;

-- Files live under "<user id>/..." so each person writes only their own folder.
create policy "signed-in users view photos" on storage.objects for select to authenticated
  using (bucket_id in ('project-photos', 'work-photos'));
create policy "upload own photos" on storage.objects for insert to authenticated
  with check (bucket_id in ('project-photos', 'work-photos', 'verification-docs') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "delete own files" on storage.objects for delete to authenticated
  using ((storage.foldername(name))[1] = auth.uid()::text);
create policy "own docs or admin" on storage.objects for select to authenticated
  using (bucket_id = 'verification-docs' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- ---------- Realtime ----------
alter publication supabase_realtime add table public.messages, public.quotes, public.projects, public.milestones;

-- ===== 20261221000000_push.sql =====
-- Push notifications: devices save an Expo push token; database triggers send
-- messages through Expo's push service using pg_net (asynchronous, never blocks writes).
create extension if not exists pg_net with schema extensions;

alter table public.profiles add column if not exists push_token text;
alter table public.profiles add column if not exists notify boolean not null default true;

create or replace function public.push(target uuid, title text, body text, url text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare tok text;
begin
  if target is null or target = auth.uid() then return; end if; -- never notify yourself
  select push_token into tok from profiles where id = target and notify and push_token like 'ExponentPushToken%';
  if tok is null then return; end if;
  perform net.http_post(
    url := 'https://exp.host/--/api/v2/push/send',
    headers := '{"Content-Type":"application/json","Accept":"application/json"}'::jsonb,
    body := jsonb_build_object('to', tok, 'title', title, 'body', left(body, 180), 'sound', 'default', 'data', jsonb_build_object('url', url))
  );
exception when others then
  raise warning 'push failed: %', sqlerrm; -- a failed notification must never undo the change
end $$;
revoke all on function public.push(uuid, text, text, text) from public, anon, authenticated;

-- New quote -> project owner
create or replace function public.notify_quote() returns trigger
language plpgsql security definer set search_path = public as $$
declare p projects; c profiles;
begin
  select * into p from projects where id = new.project_id;
  select * into c from profiles where id = new.contractor_id;
  perform push(p.owner_id, 'New quote on ' || p.title,
    coalesce(c.company, c.name) || ' quoted AED ' || to_char(new.price, 'FM999,999,999'), '/project/' || p.id);
  return new;
end $$;
create trigger push_quote after insert on public.quotes for each row execute function public.notify_quote();

-- New message -> the other party in the thread
create or replace function public.notify_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare p projects; s profiles; target uuid;
begin
  select * into p from projects where id = new.project_id;
  select * into s from profiles where id = new.sender_id;
  target := case when new.sender_id = new.contractor_id then p.owner_id else new.contractor_id end;
  perform push(target, coalesce(s.company, s.name), new.body, '/chat/' || p.id || '/' || new.contractor_id);
  return new;
end $$;
create trigger push_message after insert on public.messages for each row execute function public.notify_message();

-- Project awarded / stage moved -> the other party
create or replace function public.notify_project() returns trigger
language plpgsql security definer set search_path = public as $$
declare stages text[] := array['Site visit','Materials','Work in progress','Snagging','Handover'];
begin
  if new.awarded_to is not null and old.awarded_to is null then
    perform push(new.awarded_to, 'You won the job', new.title || ' · AED ' || to_char(new.award_price, 'FM999,999,999'), '/job/' || new.id);
  elsif new.stage <> old.stage then
    perform push(new.owner_id, new.title, 'Moved to ' || stages[new.stage + 1] || '. Check the work and payments.', '/job/' || new.id);
  elsif new.status = 'done' and old.status <> 'done' then
    perform push(new.awarded_to, 'Job complete', new.title || ' is fully paid.', '/job/' || new.id);
  end if;
  return new;
end $$;
create trigger push_project after update on public.projects for each row execute function public.notify_project();

-- Milestone funded / released / refunded
create or replace function public.notify_milestone() returns trigger
language plpgsql security definer set search_path = public as $$
declare p projects;
begin
  if new.status = old.status then return new; end if;
  select * into p from projects where id = new.project_id;
  if new.status = 'funded' then
    perform push(p.awarded_to, 'Payment secured', new.title || ' (AED ' || to_char(new.amount, 'FM999,999,999') || ') is now in escrow for ' || p.title, '/job/' || p.id);
  elsif new.status = 'released' then
    perform push(p.awarded_to, 'Payment released', new.title || ' for ' || p.title || ' is on its way to your bank.', '/job/' || p.id);
  elsif new.status = 'refunded' then
    perform push(p.owner_id, 'Refund issued', new.title || ' for ' || p.title || ' was refunded.', '/job/' || p.id);
  end if;
  return new;
end $$;
create trigger push_milestone after update on public.milestones for each row execute function public.notify_milestone();

-- Verification decision -> contractor
create or replace function public.notify_verification() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status <> old.status and new.status in ('verified', 'rejected') then
    perform push(new.contractor_id,
      case when new.status = 'verified' then 'You are verified' else 'Verification needs changes' end,
      case when new.status = 'verified' then 'You can now quote on any open job.' else coalesce(new.note, 'Open the app to see what to fix.') end,
      '/(contractor)/verify');
  end if;
  return new;
end $$;
create trigger push_verification after update on public.verifications for each row execute function public.notify_verification();

-- Dispute raised -> other party and every admin; resolved -> both parties
create or replace function public.notify_dispute() returns trigger
language plpgsql security definer set search_path = public as $$
declare p projects; a uuid;
begin
  select * into p from projects where id = new.project_id;
  if tg_op = 'INSERT' then
    perform push(case when new.raised_by = p.owner_id then p.awarded_to else p.owner_id end,
      'Dispute opened', p.title || ': payments are paused while our team reviews.', '/job/' || p.id);
    for a in select id from profiles where role = 'admin' loop
      perform push(a, 'New dispute', p.title || ': ' || new.reason, '/admin');
    end loop;
  elsif new.status = 'resolved' and old.status <> 'resolved' then
    perform push(p.owner_id, 'Dispute resolved', p.title || ': ' || new.resolution, '/job/' || p.id);
    perform push(p.awarded_to, 'Dispute resolved', p.title || ': ' || new.resolution, '/job/' || p.id);
  end if;
  return new;
end $$;
create trigger push_dispute after insert or update on public.disputes for each row execute function public.notify_dispute();

-- ===== 20261222000000_account_deletion.sql =====
-- Account deletion (required by the App Store): let historic references survive a deleted user.
alter table public.verifications drop constraint if exists verifications_reviewed_by_fkey,
  add constraint verifications_reviewed_by_fkey foreign key (reviewed_by) references public.profiles on delete set null;
alter table public.projects drop constraint if exists projects_awarded_to_fkey,
  add constraint projects_awarded_to_fkey foreign key (awarded_to) references public.profiles on delete set null;
alter table public.disputes alter column raised_by drop not null;
alter table public.disputes drop constraint if exists disputes_raised_by_fkey,
  add constraint disputes_raised_by_fkey foreign key (raised_by) references public.profiles on delete set null;
-- New Supabase projects no longer grant table access to the API roles
-- automatically. Grant it here; row level security still decides which rows
-- each user can see or change.
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant execute on all functions in schema public to authenticated, service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to authenticated, service_role;
alter default privileges in schema public grant execute on functions to authenticated, service_role;
