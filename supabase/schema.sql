-- Sampark initial database schema.
-- Run this in the Supabase SQL Editor for your project.
-- This schema is a starting point; review policies before production launch.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  title text,
  is_group boolean not null default false,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete restrict,
  body text not null,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz,
  constraint messages_body_length check (char_length(body) <= 10000)
);

create index if not exists messages_conversation_created_idx
  on public.messages (conversation_id, created_at desc);
create index if not exists conversation_members_user_idx
  on public.conversation_members (user_id, conversation_id);

alter table public.profiles enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;

-- SECURITY DEFINER helper avoids recursive RLS checks on membership lookups.
create or replace function public.is_conversation_member(_conversation_id uuid, _user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    exists (
      select 1 from public.conversation_members own_membership
      where own_membership.conversation_id = _conversation_id
        and own_membership.user_id = auth.uid()
    )
    and exists (
      select 1 from public.conversation_members target_membership
      where target_membership.conversation_id = _conversation_id
        and target_membership.user_id = _user_id
    );
$$;

create or replace function public.is_conversation_creator(_conversation_id uuid, _user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select _user_id = auth.uid() and exists (
    select 1
    from public.conversations c
    where c.id = _conversation_id
      and c.created_by = auth.uid()
  );
$$;

revoke all on function public.is_conversation_member(uuid, uuid) from public, anon;
revoke all on function public.is_conversation_creator(uuid, uuid) from public, anon;
grant execute on function public.is_conversation_member(uuid, uuid) to authenticated;
grant execute on function public.is_conversation_creator(uuid, uuid) to authenticated;

-- Profiles: signed-in users can read profiles; users can only edit their own.
drop policy if exists "Signed-in users can read profiles" on public.profiles;
create policy "Signed-in users can read profiles"
  on public.profiles for select to authenticated using (true);
drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert to authenticated with check (auth.uid() = id);
drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- Conversation visibility is restricted to members.
drop policy if exists "Members can read conversations" on public.conversations;
create policy "Members can read conversations"
  on public.conversations for select to authenticated
  using (public.is_conversation_member(id, auth.uid()));
drop policy if exists "Users can create conversations" on public.conversations;
create policy "Users can create conversations"
  on public.conversations for insert to authenticated
  with check (created_by = auth.uid());

drop policy if exists "Members can read membership" on public.conversation_members;
create policy "Members can read membership"
  on public.conversation_members for select to authenticated
  using (public.is_conversation_member(conversation_id, auth.uid()));
drop policy if exists "Creator can add initial members" on public.conversation_members;
create policy "Creator can add initial members"
  on public.conversation_members for insert to authenticated
  with check (public.is_conversation_creator(conversation_id, auth.uid()));

drop policy if exists "Members can read messages" on public.messages;
create policy "Members can read messages"
  on public.messages for select to authenticated
  using (public.is_conversation_member(conversation_id, auth.uid()));
drop policy if exists "Members can send own messages" on public.messages;
create policy "Members can send own messages"
  on public.messages for insert to authenticated
  with check (
    sender_id = auth.uid()
    and public.is_conversation_member(conversation_id, auth.uid())
  );

-- Allow the sender to roll back a message if its attachment upload fails.
drop policy if exists "Users can delete own messages" on public.messages;
create policy "Users can delete own messages"
  on public.messages for delete to authenticated
  using (sender_id = auth.uid());

-- Create a profile automatically after each new auth signup.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', ''));
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Enable realtime delivery for new messages.
do $$
begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then
  null;
when undefined_object then
  raise notice 'Create the supabase_realtime publication in Supabase if it is unavailable.';
end $$;


-- Create or return a one-to-one conversation for the signed-in user and target.
create or replace function public.create_direct_conversation(target_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  existing_conversation_id uuid;
  new_conversation_id uuid;
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;
  if target_user_id is null or target_user_id = current_user_id then
    raise exception 'Choose another valid user';
  end if;
  if not exists (select 1 from auth.users u where u.id = target_user_id) then
    raise exception 'User not found';
  end if;

  select c.id into existing_conversation_id
  from public.conversations c
  where c.is_group = false
    and exists (
      select 1 from public.conversation_members cm
      where cm.conversation_id = c.id and cm.user_id = current_user_id
    )
    and exists (
      select 1 from public.conversation_members cm
      where cm.conversation_id = c.id and cm.user_id = target_user_id
    )
    and (
      select count(*) from public.conversation_members cm
      where cm.conversation_id = c.id
    ) = 2
  limit 1;

  if existing_conversation_id is not null then
    return existing_conversation_id;
  end if;

  insert into public.conversations (created_by, is_group)
  values (current_user_id, false)
  returning id into new_conversation_id;

  insert into public.conversation_members (conversation_id, user_id)
  values (new_conversation_id, current_user_id), (new_conversation_id, target_user_id);

  return new_conversation_id;
end;
$$;

revoke all on function public.create_direct_conversation(uuid) from public, anon;
grant execute on function public.create_direct_conversation(uuid) to authenticated;


-- Create a group conversation and add the creator plus selected members atomically.
create or replace function public.create_group_conversation(group_title text, member_ids uuid[])
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  new_conversation_id uuid;
  requested_count integer;
  valid_count integer;
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;
  if nullif(trim(group_title), '') is null or char_length(trim(group_title)) > 80 then
    raise exception 'Group name must be between 1 and 80 characters';
  end if;
  if member_ids is null then
    raise exception 'Choose at least one other member';
  end if;

  select count(distinct u.user_id) into requested_count
  from unnest(member_ids) as u(user_id)
  where u.user_id is not null and u.user_id <> current_user_id;
  if requested_count < 1 or requested_count > 99 then
    raise exception 'A group must have 2 to 100 members';
  end if;

  select count(distinct u.id) into valid_count
  from auth.users u
  where u.id = any(member_ids) and u.id <> current_user_id;
  if valid_count <> requested_count then
    raise exception 'One or more selected users do not exist';
  end if;

  insert into public.conversations (title, is_group, created_by)
  values (trim(group_title), true, current_user_id)
  returning id into new_conversation_id;

  insert into public.conversation_members (conversation_id, user_id)
  values (new_conversation_id, current_user_id);

  insert into public.conversation_members (conversation_id, user_id)
  select new_conversation_id, u.user_id
  from (select distinct unnest(member_ids) as user_id) as u
  where u.user_id is not null and u.user_id <> current_user_id;

  return new_conversation_id;
end;
$$;

revoke all on function public.create_group_conversation(text, uuid[]) from public, anon;
grant execute on function public.create_group_conversation(text, uuid[]) to authenticated;

-- Media metadata is separate from message text; file bytes stay in private Storage.
create table if not exists public.message_attachments (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete restrict,
  storage_path text not null unique,
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 52428800),
  created_at timestamptz not null default now()
);

create index if not exists message_attachments_message_idx
  on public.message_attachments (message_id);

alter table public.message_attachments enable row level security;

drop policy if exists "Members can read message attachments" on public.message_attachments;
create policy "Members can read message attachments"
  on public.message_attachments for select to authenticated
  using (public.is_conversation_member(conversation_id, auth.uid()));

drop policy if exists "Members can add own message attachments" on public.message_attachments;
create policy "Members can add own message attachments"
  on public.message_attachments for insert to authenticated
  with check (
    sender_id = auth.uid()
    and public.is_conversation_member(conversation_id, auth.uid())
    and exists (
      select 1 from public.messages m
      where m.id = message_id
        and m.conversation_id = message_attachments.conversation_id
        and m.sender_id = auth.uid()
    )
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'sampark-chat-media',
  'sampark-chat-media',
  false,
  52428800,
  array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/quicktime','application/pdf','text/plain']
)
on conflict (id) do update
set public = false, file_size_limit = 52428800,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Conversation members can view chat media" on storage.objects;
create policy "Conversation members can view chat media"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'sampark-chat-media'
    and public.is_conversation_member((storage.foldername(name))[1]::uuid, auth.uid())
  );

drop policy if exists "Members can upload own chat media" on storage.objects;
create policy "Members can upload own chat media"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'sampark-chat-media'
    and (storage.foldername(name))[2] = auth.uid()::text
    and public.is_conversation_member((storage.foldername(name))[1]::uuid, auth.uid())
  );

drop policy if exists "Members can delete own chat media" on storage.objects;
create policy "Members can delete own chat media"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'sampark-chat-media'
    and (storage.foldername(name))[2] = auth.uid()::text
    and public.is_conversation_member((storage.foldername(name))[1]::uuid, auth.uid())
  );


-- Device push tokens: each signed-in user can register multiple devices.
create table if not exists public.device_push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  expo_push_token text not null unique,
  platform text not null check (platform in ('ios', 'android')),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists device_push_tokens_user_idx on public.device_push_tokens(user_id);
alter table public.device_push_tokens enable row level security;
drop policy if exists "Users can view own push tokens" on public.device_push_tokens;
create policy "Users can view own push tokens" on public.device_push_tokens
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "Users can register own push tokens" on public.device_push_tokens;
create policy "Users can register own push tokens" on public.device_push_tokens
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "Users can update own push tokens" on public.device_push_tokens;
create policy "Users can update own push tokens" on public.device_push_tokens
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "Users can delete own push tokens" on public.device_push_tokens;
create policy "Users can delete own push tokens" on public.device_push_tokens
  for delete to authenticated using (user_id = auth.uid());

-- Native call push tokens are separate from Expo notification tokens.
-- Tokens are written only through the authenticated register-call-push-token Edge Function.
create table if not exists public.call_push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null check (platform in ('ios_voip', 'android_fcm')),
  push_token text not null unique,
  device_id text,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists call_push_tokens_user_idx on public.call_push_tokens(user_id);
alter table public.call_push_tokens enable row level security;
drop policy if exists "Users can view own call push tokens" on public.call_push_tokens;
create policy "Users can view own call push tokens" on public.call_push_tokens
  for select to authenticated using (user_id = auth.uid());
-- No client insert/update/delete policies: token writes go through the JWT-verified Edge Function.

-- Call invitations coordinate ringing, accept/reject, and hang-up between members.
create table if not exists public.call_invitations (
  id uuid primary key default gen_random_uuid(),
  call_id uuid not null,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  caller_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  video boolean not null default false,
  status text not null default 'ringing'
    check (status in ('ringing', 'accepted', 'rejected', 'cancelled', 'ended', 'missed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint call_invitation_not_self check (caller_id <> recipient_id),
  constraint call_invitation_call_recipient_unique unique (call_id, recipient_id)
);
create index if not exists call_invitations_recipient_status_idx
  on public.call_invitations(recipient_id, status, created_at desc);
create index if not exists call_invitations_caller_idx
  on public.call_invitations(caller_id, call_id);

alter table public.call_invitations enable row level security;

drop policy if exists "Call participants can read invitations" on public.call_invitations;
create policy "Call participants can read invitations"
  on public.call_invitations for select to authenticated
  using (caller_id = auth.uid() or recipient_id = auth.uid());

drop policy if exists "Conversation members can invite other members" on public.call_invitations;
create policy "Conversation members can invite other members"
  on public.call_invitations for insert to authenticated
  with check (
    caller_id = auth.uid()
    and public.is_conversation_member(conversation_id, auth.uid())
    and public.is_conversation_member(conversation_id, recipient_id)
  );

-- State changes go through narrow SECURITY DEFINER RPCs so clients cannot
-- rewrite call participants, room IDs, or conversation IDs.
drop policy if exists "Recipient can respond to call invitation" on public.call_invitations;
drop policy if exists "Caller can end call invitation" on public.call_invitations;
revoke update on public.call_invitations from authenticated;

create or replace function public.respond_to_call_invitation(invitation_id uuid, response text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  changed integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if response not in ('accepted', 'rejected', 'missed') then
    raise exception 'Invalid call response';
  end if;
  update public.call_invitations
    set status = 'missed', updated_at = now()
    where id = invitation_id and recipient_id = auth.uid()
      and status = 'ringing'
      and created_at <= now() - interval '45 seconds';

  update public.call_invitations
    set status = response, updated_at = now()
    where id = invitation_id and recipient_id = auth.uid()
      and status = 'ringing'
      and created_at > now() - interval '45 seconds';
  get diagnostics changed = row_count;
  return changed = 1;
end;
$$;

create or replace function public.end_call_invitations(target_call_id uuid, final_status text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  changed integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if final_status not in ('cancelled', 'ended') then
    raise exception 'Invalid call end status';
  end if;
  update public.call_invitations
    set status = final_status, updated_at = now()
    where call_id = target_call_id and caller_id = auth.uid()
      and status in ('ringing', 'accepted');
  get diagnostics changed = row_count;
  return changed;
end;
$$;

revoke all on function public.respond_to_call_invitation(uuid, text) from public, anon;
grant execute on function public.respond_to_call_invitation(uuid, text) to authenticated;
revoke all on function public.end_call_invitations(uuid, text) from public, anon;
grant execute on function public.end_call_invitations(uuid, text) to authenticated;

-- Invitations that are not answered within 45 seconds become missed.
create or replace function public.expire_stale_call_invitations()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  changed integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  -- A signed-in client may expire only invitations addressed to itself.
  -- The scheduled database job below performs global cleanup independently.
  update public.call_invitations
    set status = 'missed', updated_at = now()
    where recipient_id = auth.uid()
      and status = 'ringing'
      and created_at <= now() - interval '45 seconds';
  get diagnostics changed = row_count;
  return changed;
end;
$$;

revoke all on function public.expire_stale_call_invitations() from public, anon;
grant execute on function public.expire_stale_call_invitations() to authenticated;

-- Server-side expiry: mark unanswered calls missed even when every client is offline.
-- Supabase Cron uses pg_cron; enable the extension in Dashboard > Integrations > Cron
-- if it is not already enabled for this project.
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

select cron.unschedule(jobid)
from cron.job
where jobname = 'sampark-expire-stale-calls';

select cron.schedule(
  'sampark-expire-stale-calls',
  '* * * * *',
  $$
    update public.call_invitations
    set status = 'missed', updated_at = now()
    where status = 'ringing'
      and created_at <= now() - interval '45 seconds';
  $$
);


-- Ensure call invitations are added even if messages were already published.
do $$
begin
  alter publication supabase_realtime add table public.call_invitations;
exception when duplicate_object then null;
when undefined_object then raise notice 'Create the supabase_realtime publication in Supabase if it is unavailable.';
end $$;


-- Text status updates expire automatically after 24 hours (enforced by RLS reads).
create table if not exists public.status_updates (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(trim(content)) between 1 and 500),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  constraint status_expiry_window check (expires_at > created_at and expires_at <= created_at + interval '24 hours' + interval '1 minute')
);

create index if not exists status_updates_expiry_created_idx
  on public.status_updates (expires_at, created_at desc);
create index if not exists status_updates_author_created_idx
  on public.status_updates (author_id, created_at desc);

alter table public.status_updates enable row level security;
drop policy if exists "Signed-in users can read active statuses" on public.status_updates;
create policy "Signed-in users can read active statuses"
  on public.status_updates for select to authenticated
  using (expires_at > now());
drop policy if exists "Users can publish their own status" on public.status_updates;
create policy "Users can publish their own status"
  on public.status_updates for insert to authenticated
  with check (
    author_id = auth.uid()
    and expires_at > now()
    and expires_at <= now() + interval '24 hours' + interval '1 minute'
  );
drop policy if exists "Users can delete their own status" on public.status_updates;
create policy "Users can delete their own status"
  on public.status_updates for delete to authenticated
  using (author_id = auth.uid());

-- Realtime status feed.
do $$
begin
  alter publication supabase_realtime add table public.status_updates;
exception when duplicate_object then null;
when undefined_object then raise notice 'Create supabase_realtime publication if unavailable.';
end $$;


-- Photo/video status media stays in a private bucket and expires with its status row.
alter table public.status_updates alter column content drop not null;
alter table public.status_updates add column if not exists media_path text;
alter table public.status_updates add column if not exists media_mime_type text;
alter table public.status_updates drop constraint if exists status_updates_content_check;
alter table public.status_updates drop constraint if exists status_content_or_media_check;
alter table public.status_updates add constraint status_content_or_media_check
  check (
    (content is not null and char_length(trim(content)) between 1 and 500)
    or media_path is not null
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sampark-status-media', 'sampark-status-media', false, 52428800,
        array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/quicktime'])
on conflict (id) do update
set public = false, file_size_limit = 52428800, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Users can upload own status media" on storage.objects;
create policy "Users can upload own status media"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'sampark-status-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
drop policy if exists "Users can read active status media" on storage.objects;
create policy "Users can read active status media"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'sampark-status-media'
    and exists (
      select 1 from public.status_updates s
      where s.media_path = storage.objects.name and s.expires_at > now()
    )
  );
drop policy if exists "Users can delete own status media" on storage.objects;
create policy "Users can delete own status media"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'sampark-status-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Public communities: members-only discussion posts with owner-controlled metadata.
create table if not exists public.communities (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 60),
  description text not null default '' check (char_length(description) <= 240),
  owner_id uuid not null references auth.users(id) on delete cascade,
  is_public boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists communities_public_created_idx
  on public.communities (is_public, created_at desc);

create table if not exists public.community_members (
  community_id uuid not null references public.communities(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (community_id, user_id)
);
create index if not exists community_members_user_idx
  on public.community_members (user_id, community_id);

create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists community_posts_feed_idx
  on public.community_posts (community_id, created_at desc);

alter table public.communities enable row level security;
alter table public.community_members enable row level security;
alter table public.community_posts enable row level security;

create or replace function public.is_community_member(target_community_id uuid, target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.community_members cm
    where cm.community_id = target_community_id and cm.user_id = target_user_id
  );
$$;
revoke all on function public.is_community_member(uuid, uuid) from public, anon;
grant execute on function public.is_community_member(uuid, uuid) to authenticated;

create or replace function public.get_public_community_member_count(target_community_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
  from public.community_members cm
  join public.communities c on c.id = cm.community_id
  where cm.community_id = target_community_id and c.is_public;
$$;
revoke all on function public.get_public_community_member_count(uuid) from public, anon;
grant execute on function public.get_public_community_member_count(uuid) to authenticated;

create or replace function public.create_community(community_name text, community_description text default '')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  new_community_id uuid;
begin
  if current_user_id is null then raise exception 'Authentication required'; end if;
  if nullif(trim(community_name), '') is null or char_length(trim(community_name)) > 60 then
    raise exception 'Community name must be between 2 and 60 characters';
  end if;
  if char_length(coalesce(community_description, '')) > 240 then
    raise exception 'Description must be 240 characters or fewer';
  end if;
  insert into public.communities(name, description, owner_id)
  values (trim(community_name), coalesce(trim(community_description), ''), current_user_id)
  returning id into new_community_id;
  insert into public.community_members(community_id, user_id)
  values (new_community_id, current_user_id);
  return new_community_id;
end;
$$;
revoke all on function public.create_community(text, text) from public, anon;
grant execute on function public.create_community(text, text) to authenticated;

drop policy if exists "Authenticated users can discover public communities" on public.communities;
create policy "Authenticated users can discover public communities"
  on public.communities for select to authenticated using (is_public or owner_id = auth.uid());
drop policy if exists "Owners can update their communities" on public.communities;
create policy "Owners can update their communities"
  on public.communities for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists "Members can view community membership" on public.community_members;
create policy "Members can view community membership"
  on public.community_members for select to authenticated
  using (public.is_community_member(community_id, auth.uid()));
drop policy if exists "Users can join public communities" on public.community_members;
create policy "Users can join public communities"
  on public.community_members for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.communities c where c.id = community_id and c.is_public)
  );
drop policy if exists "Users can leave communities" on public.community_members;
create policy "Users can leave communities"
  on public.community_members for delete to authenticated
  using (
    user_id = auth.uid()
    and not exists (
      select 1 from public.communities c where c.id = community_id and c.owner_id = auth.uid()
    )
  );

drop policy if exists "Members can read community posts" on public.community_posts;
create policy "Members can read community posts"
  on public.community_posts for select to authenticated
  using (public.is_community_member(community_id, auth.uid()));
drop policy if exists "Members can publish community posts" on public.community_posts;
create policy "Members can publish community posts"
  on public.community_posts for insert to authenticated
  with check (author_id = auth.uid() and public.is_community_member(community_id, auth.uid()));

do $$
begin
  alter publication supabase_realtime add table public.community_posts;
exception when duplicate_object then null;
when undefined_object then raise notice 'Create supabase_realtime publication if unavailable.';
end $$;
