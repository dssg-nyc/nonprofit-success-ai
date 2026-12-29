-- 0017_training (#124, phases 1 to 4). STAGED, NOT APPLIED. It lives under migrations/pending/
-- so the migration runner skips it. Move it up only after consent and retention are decided.
--
-- Invite-only training: a cohort, its Fellows and Associates, squads, attendance, work, the
-- weekly quiz and one completion record. The rules that matter live here, not in the browser:
--   * a role comes only from claiming an invite that staff issued to that email;
--   * an Associate can be invited only after staff approve the match that seats them;
--   * a Fellow whose Sunday absence staff confirm loses all access at once, and an
--     unconfirmed one cannot teach;
--   * work, attendance and quiz results belong to the person, so they survive a new squad;
--   * quiz answers never leave the database.
--
-- No names or emails (#28). People are numbered inside their cohort. An email is kept only as
-- a salted hash, to check that the person claiming an invite is the person it was sent to.
--
-- No table has a policy or a grant. The functions below are the only way in.

create table training_cohorts (
  id            uuid primary key default gen_random_uuid(),
  label         text not null check (char_length(btrim(label)) between 1 and 80),
  -- Staff open each week by hand. There is no calendar in the code.
  open_week     smallint not null default 1 check (open_week between 1 and 4),
  squad_cap     smallint not null default 12 check (squad_cap between 1 and 12),
  pass_mark     smallint not null default 10 check (pass_mark between 1 and 12),
  quiz_attempts smallint not null default 3 check (quiz_attempts between 1 and 5),
  email_salt    uuid not null default gen_random_uuid(),
  created_at    timestamptz not null default now()
);

create table training_enrollments (
  id          uuid primary key default gen_random_uuid(),
  cohort_id   uuid not null references training_cohorts (id) on delete cascade,
  role        text not null check (role in ('fellow', 'associate')),
  -- What screens show instead of a name: "Associate 7".
  number      integer not null,
  email_hash  text not null,
  user_id     uuid references auth.users (id) on delete set null,
  status      text not null default 'pool' check (status in ('pool', 'active', 'removed')),
  region      text check (region in ('northeast', 'south', 'midwest', 'west', 'international')),
  time_zone   text,
  windows     text[] not null default '{}',
  created_at  timestamptz not null default now(),
  unique (cohort_id, email_hash),
  unique (cohort_id, user_id),
  unique (cohort_id, role, number)
);

create table training_invites (
  -- One invite per person: sending again replaces the link, it never adds a second.
  enrollment_id uuid primary key references training_enrollments (id) on delete cascade,
  token_hash    text not null unique,
  expires_at    timestamptz not null,
  claimed_at    timestamptz
);

create table training_squads (
  id         uuid primary key default gen_random_uuid(),
  cohort_id  uuid not null references training_cohorts (id) on delete cascade,
  number     integer not null,
  -- Null while the squad waits for a replacement Fellow.
  fellow_id  uuid unique references training_enrollments (id) on delete set null,
  unique (cohort_id, number)
);

create table training_squad_members (
  -- The primary key is the "one squad per person" rule.
  enrollment_id uuid primary key references training_enrollments (id) on delete cascade,
  squad_id      uuid not null references training_squads (id) on delete cascade
);
create index training_squad_members_squad_idx on training_squad_members (squad_id);

create table training_matches (
  id         uuid primary key default gen_random_uuid(),
  cohort_id  uuid not null references training_cohorts (id) on delete cascade,
  proposal   jsonb not null,
  status     text not null default 'draft' check (status in ('draft', 'approved', 'discarded')),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  decided_by uuid references auth.users (id) on delete set null,
  decided_at timestamptz
);
create unique index training_matches_one_draft on training_matches (cohort_id) where status = 'draft';

create table training_attendance (
  enrollment_id uuid not null references training_enrollments (id) on delete cascade,
  week          smallint not null check (week between 1 and 4),
  -- 'workshop' is the Sunday class a Fellow attends. 'session' is a squad session.
  kind          text not null check (kind in ('workshop', 'session')),
  state         text not null check (state in ('present', 'pending', 'absent', 'makeup')),
  marked_by     uuid references auth.users (id) on delete set null,
  marked_at     timestamptz not null default now(),
  primary key (enrollment_id, week, kind)
);

create table training_sessions (
  squad_id  uuid not null references training_squads (id) on delete cascade,
  week      smallint not null check (week between 1 and 4),
  starts_at timestamptz,
  taught_at timestamptz,
  taught_by uuid references training_enrollments (id) on delete set null,
  primary key (squad_id, week)
);

create table training_items (
  enrollment_id uuid not null references training_enrollments (id) on delete cascade,
  item          text not null check (item ~ '^w[1-4]-[a-z]{2,12}$'),
  done_at       timestamptz not null default now(),
  primary key (enrollment_id, item)
);

create table training_work (
  enrollment_id uuid not null references training_enrollments (id) on delete cascade,
  week          smallint not null check (week between 1 and 4),
  body          text not null check (char_length(btrim(body)) between 1 and 3000),
  status        text not null default 'submitted' check (status in ('submitted', 'revise', 'accepted')),
  feedback      text check (char_length(feedback) <= 600),
  submitted_at  timestamptz not null default now(),
  reviewed_by   uuid references auth.users (id) on delete set null,
  reviewed_at   timestamptz,
  primary key (enrollment_id, week)
);

-- The answer key. Staff type it in; it is never in the repository or sent to a browser.
create table training_quiz_key (
  question_id text primary key check (question_id ~ '^w[1-4]-q[1-3]$'),
  answer      smallint not null check (answer between 0 and 3),
  hint        text check (char_length(hint) <= 200)
);

create table training_quiz_attempts (
  enrollment_id uuid not null references training_enrollments (id) on delete cascade,
  week          smallint not null check (week between 1 and 4),
  attempt       smallint not null,
  answers       jsonb not null,
  score         smallint not null,
  created_at    timestamptz not null default now(),
  primary key (enrollment_id, week, attempt)
);

create table training_completions (
  enrollment_id uuid primary key references training_enrollments (id) on delete cascade,
  record_code   text not null unique,
  score         smallint not null,
  completed_at  timestamptz not null default now()
);

create table training_help (
  id            uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references training_enrollments (id) on delete cascade,
  topic         text not null check (topic in ('missed', 'access', 'accommodation', 'rematch')),
  note          text check (char_length(note) <= 500),
  created_at    timestamptz not null default now(),
  resolved_at   timestamptz
);
create index training_help_enrollment_idx on training_help (enrollment_id);

-- Who changed what, and when. Never the content of someone's work.
create table training_log (
  id         bigint generated always as identity primary key,
  cohort_id  uuid not null references training_cohorts (id) on delete cascade,
  actor      uuid references auth.users (id) on delete set null,
  action     text not null,
  subject    uuid,
  detail     text,
  at         timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['cohorts','enrollments','invites','squads','squad_members','matches','attendance',
                           'sessions','items','work','quiz_key','quiz_attempts','completions','help','log'] loop
    execute format('alter table training_%s enable row level security', t);
    execute format('alter table training_%s force row level security', t);
    execute format('revoke all on training_%s from anon, authenticated', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Helpers. Not callable by any API role.
-- ---------------------------------------------------------------------------

create function training_hash(p_text text) returns text
language sql immutable set search_path = ''
as $$ select encode(sha256(convert_to(p_text, 'UTF8')), 'hex') $$;

create function training_note(p_cohort uuid, p_action text, p_subject uuid, p_detail text default null) returns void
language sql security definer set search_path = ''
as $$
  insert into public.training_log (cohort_id, actor, action, subject, detail)
  values (p_cohort, auth.uid(), p_action, p_subject, p_detail);
$$;

create function training_staff_only() returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.users where id = auth.uid() and role = 'admin') then
    raise exception 'staff_only' using errcode = 'insufficient_privilege';
  end if;
end;
$$;

-- The caller's active enrollment. Every learner function starts here, so removal ends all of them.
create function training_me() returns public.training_enrollments
language plpgsql stable security definer set search_path = ''
as $$
declare v public.training_enrollments;
begin
  select * into v from public.training_enrollments
   where user_id = auth.uid() and status = 'active'
   order by created_at desc limit 1;
  if v.id is null then
    raise exception 'no_training_access' using errcode = 'insufficient_privilege';
  end if;
  return v;
end;
$$;

create function training_open_week(p_cohort uuid, p_week int) returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if p_week is null or p_week < 1 or p_week > (select open_week from public.training_cohorts where id = p_cohort) then
    raise exception 'week_not_open';
  end if;
end;
$$;

-- When this Fellow's week was taught, or null. A replacement takes over the squad's taught weeks:
-- those sessions cannot be taught again, so without this they could never finish.
create function training_taught_at(p_enrollment uuid, p_week int) returns timestamptz
language sql stable security definer set search_path = ''
as $$
  select max(s.taught_at) from public.training_sessions s
   where s.week = p_week
     and (s.taught_by = p_enrollment or s.squad_id = (select id from public.training_squads where fellow_id = p_enrollment));
$$;

-- One person's four weeks. The same shape for the learner, their Fellow and staff. Staff load
-- every person at once, so p_brief leaves out the text of work they do not review.
create function training_weeks(p_enrollment uuid, p_brief boolean default false) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_agg(jsonb_build_object(
      'week', w,
      'workshop', (select state from public.training_attendance a where a.enrollment_id = p_enrollment and a.week = w and kind = 'workshop'),
      'session', (select state from public.training_attendance a where a.enrollment_id = p_enrollment and a.week = w and kind = 'session'),
      'taught_at', public.training_taught_at(p_enrollment, w),
      'done', coalesce((select jsonb_agg(item order by item) from public.training_items i
                         where i.enrollment_id = p_enrollment and i.item like 'w' || w || '-%'), '[]'::jsonb),
      'work', (select jsonb_build_object('body', case when p_brief then '' else body end, 'status', status, 'feedback', feedback, 'reviewed_at', reviewed_at)
                 from public.training_work k where k.enrollment_id = p_enrollment and k.week = w),
      'quiz', (select jsonb_build_object('attempts', count(*), 'best', max(score))
                 from public.training_quiz_attempts q where q.enrollment_id = p_enrollment and q.week = w)
    ) order by w)
  from generate_series(1, 4) w;
$$;

-- Writes the completion record the first time every requirement is met, and never again.
create function training_check_completion(p_enrollment uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  e       public.training_enrollments;
  v_mark  int;
  v_score int;
  v_led   int;
  v_came  int;
begin
  -- Locked, so two last steps at the same moment cannot each miss the other.
  select * into e from public.training_enrollments where id = p_enrollment for update;
  if e.status <> 'active' then return; end if;
  select pass_mark into v_mark from public.training_cohorts where id = e.cohort_id;
  select coalesce(sum(best), 0) into v_score
    from (select max(score) best from public.training_quiz_attempts where enrollment_id = e.id group by week) x;
  select count(*) into v_came from public.training_attendance
   where enrollment_id = e.id and state in ('present', 'makeup')
     and kind = case e.role when 'fellow' then 'workshop' else 'session' end;
  select count(public.training_taught_at(e.id, w)) into v_led from generate_series(1, 4) w;
  if v_score >= v_mark and v_came = 4 and (e.role = 'associate' or v_led = 4)
     and (select count(*) from public.training_work where enrollment_id = e.id and status = 'accepted') = 4 then
    insert into public.training_completions (enrollment_id, record_code, score)
    values (e.id, upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)), v_score)
    on conflict (enrollment_id) do nothing;
  end if;
end;
$$;

-- Ends someone's participation. Their work stays. A Fellow's squad waits for a replacement.
create function training_end(p_enrollment uuid, p_why text) returns void
language plpgsql security definer set search_path = ''
as $$
declare e public.training_enrollments;
begin
  update public.training_enrollments set status = 'removed' where id = p_enrollment returning * into e;
  update public.training_squads set fellow_id = null where fellow_id = p_enrollment;
  delete from public.training_squad_members where enrollment_id = p_enrollment;
  delete from public.training_invites where enrollment_id = p_enrollment and claimed_at is null;
  perform public.training_note(e.cohort_id, 'removed', p_enrollment, p_why);
end;
$$;

-- ---------------------------------------------------------------------------
-- What a learner can do
-- ---------------------------------------------------------------------------

-- 'fellow', 'associate', 'ended', or null for someone never enrolled. Picks the home screen.
create function my_training_role() returns text
language sql stable security definer set search_path = ''
as $$
  select case when status = 'active' then role else 'ended' end
    from public.training_enrollments
   where user_id = auth.uid()
   order by (status = 'active') desc, created_at desc limit 1;
$$;

create function my_training() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  me      public.training_enrollments := public.training_me();
  v_squad public.training_squads;
begin
  select s.* into v_squad from public.training_squads s
   where s.fellow_id = me.id
      or s.id = (select squad_id from public.training_squad_members where enrollment_id = me.id)
   limit 1;
  return jsonb_build_object(
    'role', me.role, 'number', me.number, 'region', me.region, 'time_zone', me.time_zone, 'windows', to_jsonb(me.windows),
    'cohort', (select jsonb_build_object('label', label, 'open_week', open_week, 'pass_mark', pass_mark, 'quiz_attempts', quiz_attempts)
                 from public.training_cohorts where id = me.cohort_id),
    'weeks', public.training_weeks(me.id),
    'completion', (select jsonb_build_object('code', record_code, 'at', completed_at, 'score', score)
                     from public.training_completions where enrollment_id = me.id),
    'help_open', (select count(*) from public.training_help where enrollment_id = me.id and resolved_at is null),
    'squad', case when v_squad.id is null then null else jsonb_build_object(
      'number', v_squad.number,
      'fellow_number', (select number from public.training_enrollments where id = v_squad.fellow_id),
      'size', (select count(*) from public.training_squad_members where squad_id = v_squad.id),
      -- A count only: an Associate never sees another Associate's progress.
      'ready', (select count(*) from public.training_squad_members m
                 where m.squad_id = v_squad.id and exists (
                   select 1 from public.training_work k join public.training_cohorts c on c.id = v_squad.cohort_id
                    where k.enrollment_id = m.enrollment_id and k.week = c.open_week)),
      'sessions', coalesce((select jsonb_agg(jsonb_build_object('week', week, 'starts_at', starts_at, 'taught_at', taught_at) order by week)
                              from public.training_sessions where squad_id = v_squad.id), '[]'::jsonb),
      'members', case when v_squad.fellow_id = me.id then coalesce((
          select jsonb_agg(jsonb_build_object('id', e.id, 'number', e.number, 'joined', e.status = 'active',
                                              'weeks', public.training_weeks(e.id)) order by e.number)
            from public.training_squad_members m join public.training_enrollments e on e.id = m.enrollment_id
           where m.squad_id = v_squad.id), '[]'::jsonb) end
    ) end
  );
end;
$$;

create function claim_training_invite(p_token text) returns text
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

  update public.training_enrollments set user_id = auth.uid(), status = 'active' where id = e.id;
  update public.training_invites set claimed_at = now() where enrollment_id = e.id;
  perform public.training_note(e.cohort_id, 'joined', e.id);
  return e.role;
end;
$$;

create function training_valid_windows(p_windows text[]) returns boolean
language sql immutable set search_path = ''
as $$
  select p_windows is not null and cardinality(p_windows) <= 18
     and not exists (select 1 from unnest(p_windows) x where x is null or x !~ '^(mon|tue|wed|thu|fri|sat)-(am|pm|eve)$');
$$;

create function set_training_availability(p_region text, p_time_zone text, p_windows text[]) returns void
language plpgsql security definer set search_path = ''
as $$
declare me public.training_enrollments := public.training_me();
begin
  if not public.training_valid_windows(p_windows)
     or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_time_zone) then
    raise exception 'invalid_availability';
  end if;
  update public.training_enrollments set region = p_region, time_zone = p_time_zone, windows = p_windows where id = me.id;
end;
$$;

create function set_training_item(p_item text, p_done boolean) returns void
language plpgsql security definer set search_path = ''
as $$
declare me public.training_enrollments := public.training_me();
begin
  if p_item !~ '^w[1-4]-[a-z]{2,12}$' then raise exception 'invalid_item'; end if;
  perform public.training_open_week(me.cohort_id, substr(p_item, 2, 1)::int);
  if not p_done then
    delete from public.training_items where enrollment_id = me.id and item = p_item;
  elsif (select count(*) from public.training_items where enrollment_id = me.id) < 40 then
    insert into public.training_items (enrollment_id, item) values (me.id, p_item) on conflict do nothing;
  end if;
end;
$$;

create function submit_training_work(p_week int, p_body text) returns void
language plpgsql security definer set search_path = ''
as $$
declare me public.training_enrollments := public.training_me();
begin
  perform public.training_open_week(me.cohort_id, p_week);
  insert into public.training_work as k (enrollment_id, week, body) values (me.id, p_week, btrim(p_body))
  on conflict (enrollment_id, week) do update
     set body = excluded.body, status = 'submitted', submitted_at = now()
   where k.status <> 'accepted';
  if not found then raise exception 'already_accepted'; end if;
end;
$$;

create function ask_training_help(p_topic text, p_note text default null) returns void
language plpgsql security definer set search_path = ''
as $$
declare me public.training_enrollments := public.training_me();
begin
  if (select count(*) from public.training_help where enrollment_id = me.id and resolved_at is null) >= 5 then
    raise exception 'too_many_requests';
  end if;
  insert into public.training_help (enrollment_id, topic, note) values (me.id, p_topic, nullif(btrim(p_note), ''));
end;
$$;

-- Grades three answers. Says which were right and gives a hint, never the answer itself.
create function submit_training_quiz(p_week int, p_answers jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me        public.training_enrollments := public.training_me();
  v_max     int;
  v_used    int;
  v_best    int;
  v_score   int;
  v_results jsonb;
begin
  perform public.training_open_week(me.cohort_id, p_week);
  -- Serialise this learner's attempts, so a double click cannot spend two.
  perform 1 from public.training_enrollments where id = me.id for update;

  if me.role = 'associate' and not (
       exists (select 1 from public.training_attendance where enrollment_id = me.id and week = p_week and kind = 'session' and state in ('present', 'makeup'))
       and exists (select 1 from public.training_work where enrollment_id = me.id and week = p_week))
     or me.role = 'fellow' and public.training_taught_at(me.id, p_week) is null then
    raise exception 'quiz_locked';
  end if;
  if (select count(*) from public.training_quiz_key where question_id like 'w' || p_week || '-%') <> 3 then
    raise exception 'quiz_not_ready';
  end if;
  if exists (select 1 from generate_series(1, 3) n
              where coalesce(p_answers ->> format('w%s-q%s', p_week, n), '') !~ '^[0-3]$') then
    raise exception 'invalid_answers';
  end if;

  select quiz_attempts into v_max from public.training_cohorts where id = me.cohort_id;
  select count(*), max(score) into v_used, v_best from public.training_quiz_attempts where enrollment_id = me.id and week = p_week;
  if v_best = 3 then raise exception 'quiz_done'; end if;
  if v_used >= v_max then raise exception 'no_attempts_left'; end if;

  select count(*) filter (where ok),
         jsonb_object_agg(question_id, jsonb_build_object('correct', ok, 'hint', case when not ok then hint end))
    into v_score, v_results
    from (select question_id, hint, (p_answers ->> question_id)::int = answer as ok
            from public.training_quiz_key where question_id like 'w' || p_week || '-%') x;
  insert into public.training_quiz_attempts (enrollment_id, week, attempt, answers, score)
  values (me.id, p_week, v_used + 1,
          (select jsonb_object_agg(k, p_answers -> k) from (select format('w%s-q%s', p_week, n) k from generate_series(1, 3) n) y), v_score);
  perform public.training_check_completion(me.id);
  return jsonb_build_object('score', v_score, 'attempts_left', v_max - v_used - 1, 'results', v_results);
end;
$$;

-- ---------------------------------------------------------------------------
-- What a Fellow can do, for their own squad only
-- ---------------------------------------------------------------------------

create function training_my_squad() returns public.training_squads
language plpgsql stable security definer set search_path = ''
as $$
declare
  me public.training_enrollments := public.training_me();
  s  public.training_squads;
begin
  select * into s from public.training_squads where fellow_id = me.id;
  if s.id is null then raise exception 'no_squad' using errcode = 'insufficient_privilege'; end if;
  return s;
end;
$$;

create function schedule_training_session(p_week int, p_starts_at timestamptz) returns void
language plpgsql security definer set search_path = ''
as $$
declare s public.training_squads := public.training_my_squad();
begin
  perform public.training_open_week(s.cohort_id, p_week);
  insert into public.training_sessions as x (squad_id, week, starts_at) values (s.id, p_week, p_starts_at)
  on conflict (squad_id, week) do update set starts_at = excluded.starts_at where x.taught_at is null;
end;
$$;

-- Records a taught session: who came, and everyone else as pending.
create function record_training_session(p_week int, p_present uuid[]) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  s  public.training_squads := public.training_my_squad();
  m  uuid;
begin
  perform public.training_open_week(s.cohort_id, p_week);
  if not exists (select 1 from public.training_attendance
                  where enrollment_id = s.fellow_id and week = p_week and kind = 'workshop' and state = 'present') then
    raise exception 'workshop_not_confirmed';
  end if;
  insert into public.training_sessions as x (squad_id, week, taught_at, taught_by) values (s.id, p_week, now(), s.fellow_id)
  on conflict (squad_id, week) do update set taught_at = now(), taught_by = excluded.taught_by where x.taught_at is null;

  insert into public.training_attendance as a (enrollment_id, week, kind, state, marked_by)
  select q.enrollment_id, p_week, 'session', case when q.enrollment_id = any (p_present) then 'present' else 'pending' end, auth.uid()
    from public.training_squad_members q where q.squad_id = s.id
  on conflict (enrollment_id, week, kind) do update
     set state = excluded.state, marked_by = excluded.marked_by, marked_at = now()
   where a.state = 'pending' and excluded.state = 'present';

  for m in select enrollment_id from public.training_squad_members where squad_id = s.id order by enrollment_id loop
    perform public.training_check_completion(m);
  end loop;
  perform public.training_check_completion(s.fellow_id);
  perform public.training_note(s.cohort_id, 'session_taught', s.id, 'week ' || p_week);
end;
$$;

-- A Fellow for their own squad, or staff for anyone. Covers make-ups and corrections.
create function mark_training_session(p_enrollment uuid, p_week int, p_state text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_staff boolean := exists (select 1 from public.users where id = auth.uid() and role = 'admin');
  s       public.training_squads;
  e       public.training_enrollments;
begin
  select * into e from public.training_enrollments where id = p_enrollment and role = 'associate';
  if not v_staff then
    s := public.training_my_squad();
    if not exists (select 1 from public.training_squad_members where enrollment_id = p_enrollment and squad_id = s.id)
       or not exists (select 1 from public.training_sessions where squad_id = s.id and week = p_week and taught_at is not null) then
      raise exception 'not_your_squad' using errcode = 'insufficient_privilege';
    end if;
  end if;
  if e.id is null then raise exception 'person_not_found'; end if;
  insert into public.training_attendance (enrollment_id, week, kind, state, marked_by)
  values (p_enrollment, p_week, 'session', p_state, auth.uid())
  on conflict (enrollment_id, week, kind) do update set state = excluded.state, marked_by = excluded.marked_by, marked_at = now();
  perform public.training_note(e.cohort_id, 'session_attendance', p_enrollment, 'week ' || p_week || ' ' || p_state);
  perform public.training_check_completion(p_enrollment);
end;
$$;

-- An Associate's work is reviewed by their current Fellow or staff. A Fellow's, by staff.
create function review_training_work(p_enrollment uuid, p_week int, p_accept boolean, p_feedback text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_staff boolean := exists (select 1 from public.users where id = auth.uid() and role = 'admin');
  s       public.training_squads;
begin
  if not v_staff then
    s := public.training_my_squad();
    if not exists (select 1 from public.training_squad_members where enrollment_id = p_enrollment and squad_id = s.id) then
      raise exception 'not_your_squad' using errcode = 'insufficient_privilege';
    end if;
  end if;
  if not p_accept and coalesce(btrim(p_feedback), '') = '' then raise exception 'feedback_required'; end if;
  update public.training_work
     set status = case when p_accept then 'accepted' else 'revise' end,
         feedback = nullif(btrim(p_feedback), ''), reviewed_by = auth.uid(), reviewed_at = now()
   where enrollment_id = p_enrollment and week = p_week and status = 'submitted';
  if not found then raise exception 'nothing_to_review'; end if;
  perform public.training_note((select cohort_id from public.training_enrollments where id = p_enrollment),
                               'work_reviewed', p_enrollment, 'week ' || p_week || case when p_accept then ' accepted' else ' revise' end);
  perform public.training_check_completion(p_enrollment);
end;
$$;

-- ---------------------------------------------------------------------------
-- What staff can do
-- ---------------------------------------------------------------------------

create function create_training_cohort(p_label text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v uuid;
begin
  perform public.training_staff_only();
  insert into public.training_cohorts (label) values (btrim(p_label)) returning id into v;
  perform public.training_note(v, 'cohort_created', null);
  return v;
end;
$$;

create function open_training_week(p_cohort uuid, p_week int) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.training_staff_only();
  update public.training_cohorts set open_week = p_week where id = p_cohort;
  perform public.training_note(p_cohort, 'week_opened', null, 'week ' || p_week);
end;
$$;

create function add_training_person(p_cohort uuid, p_role text, p_email text, p_region text, p_time_zone text, p_windows text[]) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_salt uuid;
  v_id   uuid;
begin
  perform public.training_staff_only();
  -- The row lock hands out numbers one at a time.
  select email_salt into v_salt from public.training_cohorts where id = p_cohort for update;
  if v_salt is null then raise exception 'cohort_not_found'; end if;
  if btrim(coalesce(p_email, '')) !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then raise exception 'invalid_email'; end if;
  if not public.training_valid_windows(p_windows)
     or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_time_zone) then
    raise exception 'invalid_availability';
  end if;
  insert into public.training_enrollments (cohort_id, role, number, email_hash, region, time_zone, windows)
  values (p_cohort, p_role,
          (select coalesce(max(number), 0) + 1 from public.training_enrollments where cohort_id = p_cohort and role = p_role),
          public.training_hash(v_salt::text || lower(btrim(p_email))), p_region, p_time_zone, p_windows)
  on conflict (cohort_id, email_hash) do nothing
  returning id into v_id;
  if v_id is null then raise exception 'already_added'; end if;
  perform public.training_note(p_cohort, 'person_added', v_id, p_role);
  return v_id;
end;
$$;

-- Returns the link's secret once. Only its hash is kept.
create function issue_training_invite(p_enrollment uuid) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  e       public.training_enrollments;
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  perform public.training_staff_only();
  select * into e from public.training_enrollments where id = p_enrollment for update;
  if e.id is null or e.status <> 'pool' then raise exception 'not_invitable'; end if;
  if e.role = 'associate' and not exists (select 1 from public.training_squad_members where enrollment_id = e.id) then
    raise exception 'not_matched';
  end if;
  insert into public.training_invites (enrollment_id, token_hash, expires_at)
  values (e.id, public.training_hash(v_token), now() + interval '14 days')
  on conflict (enrollment_id) do update set token_hash = excluded.token_hash, expires_at = excluded.expires_at;
  perform public.training_note(e.cohort_id, 'invite_issued', e.id);
  return v_token;
end;
$$;

create function remove_training_person(p_enrollment uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.training_staff_only();
  perform public.training_end(p_enrollment, 'staff');
end;
$$;

create function mark_training_workshop(p_enrollment uuid, p_week int, p_state text) returns void
language plpgsql security definer set search_path = ''
as $$
declare e public.training_enrollments;
begin
  perform public.training_staff_only();
  select * into e from public.training_enrollments where id = p_enrollment for update;
  if e.id is null or e.role <> 'fellow' or e.status = 'removed' then raise exception 'person_not_found'; end if;
  if p_state not in ('present', 'pending', 'absent') then raise exception 'invalid_state'; end if;
  perform public.training_open_week(e.cohort_id, p_week);
  insert into public.training_attendance (enrollment_id, week, kind, state, marked_by)
  values (e.id, p_week, 'workshop', p_state, auth.uid())
  on conflict (enrollment_id, week, kind) do update set state = excluded.state, marked_by = excluded.marked_by, marked_at = now();
  perform public.training_note(e.cohort_id, 'workshop_attendance', e.id, 'week ' || p_week || ' ' || p_state);
  if p_state = 'absent' then
    perform public.training_end(e.id, 'missed week ' || p_week);
  else
    perform public.training_check_completion(e.id);
  end if;
end;
$$;

-- p_proposal: [{"fellow": id, "associates": [id, ...]}, ...]. Saving one replaces the last draft.
create function save_training_match(p_cohort uuid, p_proposal jsonb) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v uuid;
begin
  perform public.training_staff_only();
  perform 1 from public.training_cohorts where id = p_cohort for update;
  update public.training_matches set status = 'discarded', decided_by = auth.uid(), decided_at = now()
   where cohort_id = p_cohort and status = 'draft';
  insert into public.training_matches (cohort_id, proposal, created_by) values (p_cohort, p_proposal, auth.uid()) returning id into v;
  perform public.training_note(p_cohort, 'match_drafted', v);
  return v;
end;
$$;

-- Approval re-checks everything, because people may have changed since the draft was made.
create function decide_training_match(p_match uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  m       public.training_matches;
  g       jsonb;
  a       uuid;
  f       uuid;
  v_squad uuid;
  v_cap   int;
begin
  perform public.training_staff_only();
  select * into m from public.training_matches where id = p_match for update;
  if m.id is null or m.status <> 'draft' then raise exception 'match_not_open'; end if;
  select squad_cap into v_cap from public.training_cohorts where id = m.cohort_id for update;

  if p_approve then
    for g in select * from jsonb_array_elements(m.proposal) loop
      f := (g ->> 'fellow')::uuid;
      if not exists (select 1 from public.training_enrollments
                      where id = f and cohort_id = m.cohort_id and role = 'fellow' and status <> 'removed') then
        raise exception 'match_stale';
      end if;
      select id into v_squad from public.training_squads where fellow_id = f;
      if v_squad is null then
        insert into public.training_squads (cohort_id, number, fellow_id)
        values (m.cohort_id, (select coalesce(max(number), 0) + 1 from public.training_squads where cohort_id = m.cohort_id), f)
        returning id into v_squad;
      end if;
      for a in select x::uuid from jsonb_array_elements_text(g -> 'associates') x loop
        if not exists (select 1 from public.training_enrollments
                        where id = a and cohort_id = m.cohort_id and role = 'associate' and status <> 'removed')
           or exists (select 1 from public.training_squad_members where enrollment_id = a) then
          raise exception 'match_stale';
        end if;
        insert into public.training_squad_members (enrollment_id, squad_id) values (a, v_squad);
      end loop;
      if (select count(*) from public.training_squad_members where squad_id = v_squad) > v_cap then
        raise exception 'squad_full';
      end if;
    end loop;
  end if;

  update public.training_matches
     set status = case when p_approve then 'approved' else 'discarded' end, decided_by = auth.uid(), decided_at = now()
   where id = m.id;
  perform public.training_note(m.cohort_id, case when p_approve then 'match_approved' else 'match_discarded' end, m.id);
end;
$$;

create function reassign_training_squad(p_squad uuid, p_fellow uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare s public.training_squads;
begin
  perform public.training_staff_only();
  select * into s from public.training_squads where id = p_squad for update;
  if s.id is null or not exists (select 1 from public.training_enrollments
       where id = p_fellow and cohort_id = s.cohort_id and role = 'fellow' and status = 'active')
     or exists (select 1 from public.training_squads where fellow_id = p_fellow) then
    raise exception 'fellow_not_available';
  end if;
  update public.training_squads set fellow_id = p_fellow where id = p_squad;
  perform public.training_note(s.cohort_id, 'squad_reassigned', p_squad);
end;
$$;

create function move_training_associate(p_enrollment uuid, p_squad uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  s public.training_squads;
begin
  perform public.training_staff_only();
  select * into s from public.training_squads where id = p_squad for update;
  if s.id is null or not exists (select 1 from public.training_enrollments
       where id = p_enrollment and cohort_id = s.cohort_id and role = 'associate' and status <> 'removed') then
    raise exception 'person_not_found';
  end if;
  if (select count(*) from public.training_squad_members where squad_id = p_squad and enrollment_id <> p_enrollment)
     >= (select squad_cap from public.training_cohorts where id = s.cohort_id) then
    raise exception 'squad_full';
  end if;
  insert into public.training_squad_members (enrollment_id, squad_id) values (p_enrollment, p_squad)
  on conflict (enrollment_id) do update set squad_id = excluded.squad_id;
  perform public.training_note(s.cohort_id, 'associate_moved', p_enrollment);
end;
$$;

create function resolve_training_help(p_help uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.training_staff_only();
  update public.training_help set resolved_at = now() where id = p_help and resolved_at is null;
end;
$$;

create function set_training_quiz_key(p_question text, p_answer int, p_hint text default null) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.training_staff_only();
  insert into public.training_quiz_key (question_id, answer, hint) values (p_question, p_answer, nullif(btrim(p_hint), ''))
  on conflict (question_id) do update set answer = excluded.answer, hint = excluded.hint;
end;
$$;

-- Everything the staff screen shows. Null cohort means the newest one.
create function training_staff_view(p_cohort uuid default null) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare c public.training_cohorts;
begin
  perform public.training_staff_only();
  select * into c from public.training_cohorts where p_cohort is null or id = p_cohort order by created_at desc limit 1;
  if c.id is null then return null; end if;
  return jsonb_build_object(
    'cohort', jsonb_build_object('id', c.id, 'label', c.label, 'open_week', c.open_week, 'squad_cap', c.squad_cap),
    'cohorts', (select jsonb_agg(jsonb_build_object('id', id, 'label', label) order by created_at desc) from public.training_cohorts),
    'people', coalesce((select jsonb_agg(jsonb_build_object(
        'id', e.id, 'role', e.role, 'number', e.number, 'status', e.status, 'region', e.region, 'time_zone', e.time_zone,
        'windows', to_jsonb(e.windows),
        'squad_id', coalesce((select squad_id from public.training_squad_members where enrollment_id = e.id),
                             (select id from public.training_squads where fellow_id = e.id)),
        'invite', (select case when claimed_at is not null then 'claimed' when expires_at <= now() then 'expired' else 'sent' end
                     from public.training_invites where enrollment_id = e.id),
        'completed', exists (select 1 from public.training_completions where enrollment_id = e.id),
        'weeks', public.training_weeks(e.id, e.role = 'associate')) order by e.role desc, e.number)
      from public.training_enrollments e where e.cohort_id = c.id), '[]'::jsonb),
    'squads', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'number', number, 'fellow_id', fellow_id) order by number)
      from public.training_squads where cohort_id = c.id), '[]'::jsonb),
    'draft', (select jsonb_build_object('id', id, 'proposal', proposal)
                from public.training_matches where cohort_id = c.id and status = 'draft'),
    'help', coalesce((select jsonb_agg(jsonb_build_object('id', h.id, 'enrollment_id', h.enrollment_id, 'topic', h.topic, 'note', h.note) order by h.created_at)
      from public.training_help h join public.training_enrollments e on e.id = h.enrollment_id
     where e.cohort_id = c.id and h.resolved_at is null), '[]'::jsonb),
    -- Which questions have an answer saved. Never the answers.
    'quiz_ready', coalesce((select jsonb_agg(question_id order by question_id) from public.training_quiz_key), '[]'::jsonb),
    'log', coalesce((select jsonb_agg(x) from (
        select action, detail, at from public.training_log where cohort_id = c.id order by id desc limit 20) x), '[]'::jsonb)
  );
end;
$$;

-- Postgres lets everyone run a new function. Close them all, then open the entry points.
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname
             from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname ~ 'training' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.proname in ('my_training_role', 'my_training', 'claim_training_invite', 'set_training_availability', 'set_training_item',
                     'submit_training_work', 'ask_training_help', 'submit_training_quiz', 'schedule_training_session',
                     'record_training_session', 'mark_training_session', 'review_training_work', 'create_training_cohort',
                     'open_training_week', 'add_training_person', 'issue_training_invite', 'remove_training_person',
                     'mark_training_workshop', 'save_training_match', 'decide_training_match', 'reassign_training_squad',
                     'move_training_associate', 'resolve_training_help', 'set_training_quiz_key', 'training_staff_view') then
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
  end loop;
end;
$$;
