-- Pre-account verification. Legacy pending Users are deliberately not activated.
create table signup_states (
  email text primary key check (email=lower(btrim(email)) and length(email)<=254),
  version integer not null default 0,
  challenge_id uuid,
  code_hash text,
  expires_at timestamptz,
  attempts integer not null default 0 check(attempts between 0 and 5),
  delivery_status text not null default 'unused' check(delivery_status in ('unused','pending','sent','failed','consumed')),
  reserved_at timestamptz
);
create table signup_dispatches (
  challenge_id uuid primary key,
  email text not null references signup_states(email),
  reserved_at timestamptz not null default now()
);
create index signup_dispatches_email_time on signup_dispatches(email,reserved_at);
create table signup_proofs (
  token_hash text primary key check(token_hash ~ '^[a-f0-9]{64}$'),
  email text not null references signup_states(email),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now()+interval '10 minutes',
  consumed_at timestamptz
);
create index signup_proofs_email on signup_proofs(email);
