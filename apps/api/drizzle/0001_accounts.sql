-- Add account credentials without rewriting the Trip CRUD migration or deleting its data.
do $$ begin
  if exists(select 1 from users group by lower(btrim(email)) having count(*) > 1) then
    raise exception 'Normalized email collision requires owner review before upgrade';
  end if;
end $$;
update users set email=lower(btrim(email));
alter table users add column display_name text not null default 'Traveler';
alter table users add column password_hash text;
alter table users add column email_verified_at timestamptz;
alter table users add column auth_method text not null default 'legacy';
alter table users add column verification_version integer not null default 0 check(verification_version >= 0);
alter table users add constraint users_email_normalized check(email=lower(btrim(email)) and char_length(email)<=254);
alter table users add constraint users_display_name_length check(char_length(btrim(display_name)) between 3 and 30);
alter table users add constraint users_credential_kind check(
  (auth_method='password' and password_hash is not null) or
  (auth_method in ('google','legacy') and password_hash is null)
);
alter table sessions add column created_at timestamptz not null default now();
-- Prior development sessions provide no mailbox/credential proof.
update sessions set revoked_at=now() where revoked_at is null;
create index sessions_user_idx on sessions(user_id);
create index sessions_expiry_idx on sessions(expires_at);

create table email_verifications (
  user_id uuid primary key references users(id) on delete cascade,
  challenge_id uuid not null unique,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts integer not null default 0 check(attempts between 0 and 5),
  delivery_status text not null check(delivery_status in ('pending','sent','failed')),
  reserved_at timestamptz not null default now()
);
create table verification_dispatches (
  challenge_id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  reserved_at timestamptz not null default now()
);
create index verification_dispatches_user_time on verification_dispatches(user_id,reserved_at);
create table google_identities (
  subject text primary key check(char_length(subject) between 1 and 255),
  user_id uuid not null unique references users(id) on delete cascade
);
create table google_auth_flows (
  state_hash text primary key,
  binding_hash text not null,
  verifier_encrypted text not null,
  nonce text not null,
  remember_me boolean not null,
  expires_at timestamptz not null,
  consumed_at timestamptz
);
create index google_flows_expiry_idx on google_auth_flows(expires_at);
create table auth_rate_limits (
  key_hash text primary key,
  window_start bigint not null,
  hits integer not null check(hits > 0)
);
create index auth_rate_window_idx on auth_rate_limits(window_start);

-- Cross-table identity invariant is deferred so User and identity can be inserted atomically.
create function assert_account_identity(account_id uuid) returns void language plpgsql as $$
declare kind text;
begin
  select auth_method into kind from users where id=account_id;
  if not found then return; end if;
  if (kind='google') <> exists(select 1 from google_identities where user_id=account_id) then
    raise exception 'Account identity does not match credential kind' using errcode='23514';
  end if;
end $$;
create function check_account_identity() returns trigger language plpgsql as $$
begin
  if tg_table_name='users' then
    if tg_op <> 'DELETE' then perform assert_account_identity(new.id); end if;
  else
    if tg_op <> 'INSERT' then perform assert_account_identity(old.user_id); end if;
    if tg_op <> 'DELETE' then perform assert_account_identity(new.user_id); end if;
  end if;
  return null;
end $$;
create constraint trigger users_identity_check after insert or update on users
  deferrable initially deferred for each row execute function check_account_identity();
create constraint trigger google_identity_check after insert or update or delete on google_identities
  deferrable initially deferred for each row execute function check_account_identity();
