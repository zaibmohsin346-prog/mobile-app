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
