import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import type { Mission } from '../../lib/mission';
import { refreshOnReturn } from '../../lib/refreshOnReturn';
import MissionControl from './MissionControl';

interface Row {
  nonprofit: string;
  objective: string;
  effort?: string | null;
  started_at: string | null;
  server_now: string;
  certificate_id: string | null;
}

/** The team's real mission. Renders `fallback` until a mission exists or if the database has no missions yet. */
export default function VolunteerMission({ fallback }: { fallback: React.ReactNode }) {
  const [row, setRow] = useState<Row | null>(null);
  const [offset, setOffset] = useState(0);
  const [name, setName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const apply = useCallback((data: unknown) => {
    const next = (data as Row | null) ?? null;
    if (next) setOffset(new Date(next.server_now).getTime() - Date.now());
    setRow(next);
  }, []);

  const load = useCallback(async () => {
    const { data, error: failed } = await supabase.rpc('my_volunteer_mission');
    if (!failed) apply(data);
  }, [apply]);

  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => {
      const meta = data.user?.user_metadata ?? {};
      setName(String(meta.full_name ?? meta.name ?? ''));
    });
    void load();
  }, [load]);

  // A finished certificate cannot change, so stop asking once there is one.
  const finished = !!row?.certificate_id;
  useEffect(() => (finished ? undefined : refreshOnReturn(() => void load())), [finished, load]);

  if (!row || name === null) return <>{fallback}</>;

  const mission: Mission = {
    nonprofit: row.nonprofit,
    objective: row.objective,
    effort: row.effort,
    startedAt: row.started_at ? new Date(row.started_at) : null,
  };

  const accept = async () => {
    setBusy(true);
    setError('');
    const { data, error: failed } = await supabase.rpc('start_volunteer_mission');
    if (failed) setError('The mission did not start. Refresh and try again.');
    else apply(data);
    setBusy(false);
  };

  return (
    <>
      {error && <p role="alert" className="text-sm font-bold text-dssg-orange">{error}</p>}
      <MissionControl
        mission={mission}
        clockOffset={offset}
        defaultName={name}
        certificateId={row.certificate_id ?? undefined}
        busy={busy}
        onAccept={accept}
        onTimeUp={row.certificate_id ? undefined : load}
      />
    </>
  );
}
