-- 0021_training_consent (#132): nobody joins Training without agreeing to the consent notice.
-- Records which version they agreed to and when. Needs 0017 only.
--
-- The notice also sets how long things are kept: help requests 90 days after a cohort ends,
-- everything else 12 months. Nothing here deletes by itself; staff do it by hand.

alter table training_enrollments
  add column consent_version text,
  add column consented_at timestamptz;

-- The one-argument claim would admit someone without consent, so it goes.
drop function claim_training_invite(text);

create function claim_training_invite(p_token text, p_notice_version text) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_email text;
  v_inv   public.training_invites;
  e       public.training_enrollments;
begin
  if auth.uid() is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'sign_in_required' using errcode = 'insufficient_privilege';
  end if;
  select lower(btrim(email)) into v_email from auth.users where id = auth.uid() and email_confirmed_at is not null;
  if v_email is null then raise exception 'email_not_confirmed'; end if;
  -- TRAINING_NOTICE_VERSION in src/lib/trainingNotice.ts.
  if p_notice_version is distinct from '2026-12-30' then raise exception 'consent_required'; end if;

  select * into v_inv from public.training_invites where token_hash = public.training_hash(p_token) for update;
  if v_inv.enrollment_id is null then raise exception 'invite_not_found'; end if;
  select * into e from public.training_enrollments where id = v_inv.enrollment_id for update;
  if v_inv.claimed_at is not null then
    if e.user_id = auth.uid() and e.status = 'active' then return e.role; end if;
    raise exception 'invite_used';
  end if;
  if v_inv.expires_at <= now() then raise exception 'invite_expired'; end if;
  if e.status <> 'pool' then raise exception 'invite_not_found'; end if;
  if e.email_hash <> public.training_hash((select email_salt from public.training_cohorts where id = e.cohort_id)::text || v_email) then
    raise exception 'invite_other_email';
  end if;

  update public.training_enrollments set user_id = auth.uid(), status = 'active', consent_version = p_notice_version, consented_at = now()
   where id = e.id;
  update public.training_invites set claimed_at = now() where enrollment_id = e.id;
  perform public.training_note(e.cohort_id, 'joined', e.id);
  return e.role;
end;
$$;

revoke all on function claim_training_invite(text, text) from public, anon, authenticated;
grant execute on function claim_training_invite(text, text) to authenticated;
