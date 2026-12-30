import { useEffect, useState } from 'react';
import { CHECKPOINTS, briefingLines, formatCountdown, missionEnd, type Mission } from '../../lib/mission';
import { SPRINT_HOURS, SPRINT_STAGES, sprintState } from '../../lib/volunteerSprint';
import CertificateCard from './CertificateCard';
import './mission.css';

interface Props {
  mission: Mission;
  /** Server time minus this device's time, so a wrong clock does not move the countdown. */
  clockOffset?: number;
  defaultName: string;
  certificateId?: string;
  preview?: boolean;
  busy?: boolean;
  onAccept: () => void;
  /** Called once when the countdown reaches zero, to ask the server for the certificate. */
  onTimeUp?: () => void;
}

function readDone(key: string): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, boolean>;
  } catch {
    return {};
  }
}

export default function MissionControl({ mission, clockOffset = 0, defaultName, certificateId, preview = false, busy, onAccept, onTimeUp }: Props) {
  const [now, setNow] = useState(() => Date.now());
  const storeKey = `dssg_mission_${preview ? 'preview' : (mission.startedAt?.getTime() ?? 'new')}`;
  const [done, setDone] = useState<Record<string, boolean>>(() => readDone(storeKey));
  const state = sprintState(mission.startedAt, new Date(now + clockOffset));

  useEffect(() => {
    if (state.status !== 'running') return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [state.status]);

  useEffect(() => {
    setNow(Date.now());
    setDone(readDone(storeKey));
  }, [storeKey]);

  useEffect(() => {
    if (state.status === 'closed') onTimeUp?.();
  }, [state.status, onTimeUp]);

  const toggle = (id: string) => {
    const next = { ...done, [id]: !done[id] };
    setDone(next);
    try {
      localStorage.setItem(storeKey, JSON.stringify(next));
    } catch {
      // Storage blocked: ticks last until the page closes.
    }
  };

  if (state.status === 'not_started') {
    return (
      <section className="mission" aria-labelledby="mission-title">
        <div className="mission-radar" aria-hidden="true" />
        <p className="mission-label">Incoming transmission · Mission briefing</p>
        <h2 id="mission-title" className="mission-title">{mission.nonprofit}</h2>
        {briefingLines(mission).map((line) => (
          <p key={line} className="mission-line">{line}</p>
        ))}
        <button type="button" className="mission-btn mt-3" onClick={onAccept} disabled={busy}>
          Accept the mission
        </button>
        <p className="text-xs mt-3">The {SPRINT_HOURS}-hour clock starts for your whole team when one of you accepts.</p>
      </section>
    );
  }

  if (state.status === 'closed') {
    return (
      <section className="mission" aria-labelledby="mission-title">
        <p className="mission-stamp">MISSION COMPLETE</p>
        <h2 id="mission-title" className="mission-title">You showed up for {mission.nonprofit}</h2>
        <p className="mission-line">{SPRINT_HOURS} hours ago this was a problem waiting for help. Your team took it on.</p>
        <p className="mission-line">Before you go: check the handoff is written, then tell your team one thing they did well.</p>
        {preview || certificateId ? (
          <CertificateCard
            nonprofit={mission.nonprofit}
            effort={mission.effort}
            completedOn={missionEnd(mission.startedAt!)}
            certificateId={certificateId}
            defaultName={defaultName}
            preview={preview}
          />
        ) : (
          <p role="status" className="text-sm mt-3">
            No certificate on this account yet. It goes to people who were on the team before the 48 hours ended.
          </p>
        )}
      </section>
    );
  }

  const stage = state.stageIndex ?? 0;
  const elapsed = 100 - (state.msLeft / (SPRINT_HOURS * 60 * 60 * 1000)) * 100;
  return (
    <section className="mission" aria-labelledby="mission-title">
      <div className="mission-radar" aria-hidden="true" />
      <p className="mission-label">Mission in progress · {mission.nonprofit}</p>
      <p className="mission-clock" role="timer" aria-label="Time left">{formatCountdown(state.msLeft)}</p>
      <div className="mission-track" role="progressbar" aria-label="Sprint elapsed" aria-valuenow={Math.round(elapsed)} aria-valuemin={0} aria-valuemax={100}>
        <div style={{ width: `${elapsed}%` }} />
      </div>
      <h2 id="mission-title" className="mission-title mt-4">
        Stage {stage + 1} of {SPRINT_STAGES.length}: {SPRINT_STAGES[stage].name}
      </h2>
      <p>{SPRINT_STAGES[stage].goal}</p>
      <p className="text-sm mt-2">Objective: {mission.objective}</p>
      <ul className="relative z-10 mt-4 space-y-2">
        {CHECKPOINTS[stage].map((item, i) => {
          const id = `${stage}-${i}`;
          return (
            <li key={id}>
              <label className="flex gap-3 items-start cursor-pointer">
                <input type="checkbox" className="mt-1 h-5 w-5 accent-orange-500" checked={!!done[id]} onChange={() => toggle(id)} />
                <span className={done[id] ? 'line-through opacity-70' : ''}>{item}</span>
              </label>
            </li>
          );
        })}
      </ul>
      <p className="text-xs mt-3">Ticks are saved on this device only.</p>
    </section>
  );
}
