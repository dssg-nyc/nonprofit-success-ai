-- 0008_onboarding — remember, on the account, that a client finished first-time onboarding
-- (NPS #79).
--
-- The SPA's FirstTimeIntakeGate used to keep "onboarding done" in localStorage, so a client
-- who signed in on another device or browser, or cleared storage, was sent through the
-- organization intake again. The flag now lives on the profile row.
--
-- users.onboarded_at is not PII (#28): a timestamp, no name or email. The client sets it
-- through the existing users_update_self policy; the immutability trigger makes it set-once:
-- the first write is stamped with the server's now() (a client cannot back- or forward-date
-- it), and once set it can be neither changed nor cleared by an API role.

alter table users add column onboarded_at timestamptz;

comment on column users.onboarded_at is
  'When the client finished first-time onboarding (FirstTimeIntakeGate). Null until then. '
  'Set once by the user through users_update_self; the value is always the server''s now(). '
  'Immutable after it is set (users_enforce_immutable).';

create or replace function users_enforce_immutable()
returns trigger
language plpgsql
as $$
begin
  if new.role is distinct from old.role then
    raise exception 'users.role is immutable' using errcode = 'check_violation';
  end if;
  if new.id is distinct from old.id then
    raise exception 'users.id is immutable' using errcode = 'check_violation';
  end if;
  if new.salesforce_contact_id is distinct from old.salesforce_contact_id
     and current_user in ('anon', 'authenticated', 'service_role') then
    raise exception 'users.salesforce_contact_id is linked only out of band'
      using errcode = 'check_violation';
  end if;
  if new.created_at is distinct from old.created_at then
    raise exception 'users.created_at is immutable' using errcode = 'check_violation';
  end if;
  if new.onboarded_at is distinct from old.onboarded_at then
    if old.onboarded_at is not null then
      raise exception 'users.onboarded_at is set once' using errcode = 'check_violation';
    end if;
    -- Whatever the client sent, the record is the server's clock.
    new.onboarded_at := now();
  end if;
  new.updated_at := now();
  return new;
end;
$$;
