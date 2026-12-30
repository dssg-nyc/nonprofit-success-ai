import { useCallback, useEffect, useState } from 'react';
import type { Json } from '../../lib/database.types';
import { supabase } from '../../lib/supabase';
import type { TrainingRole } from '../../lib/trainingGate';
import { sampleTraining } from '../../lib/trainingSample';
import { NOT_LOADED, applyInMemory, trainingError, type QuizResult, type TrainingAction, type TrainingState } from '../../lib/trainingState';

type RunResult = { ok: true; quiz?: QuizResult } | { ok: false; message: string };
export type Run = (action: TrainingAction) => Promise<RunResult>;

function send(a: TrainingAction) {
  switch (a.type) {
    case 'item': return supabase.rpc('set_training_item', { p_item: a.item, p_done: a.done });
    case 'work': return supabase.rpc('submit_training_work', { p_week: a.week, p_body: a.body });
    case 'quiz': return supabase.rpc('submit_training_quiz', { p_week: a.week, p_answers: a.answers as Json });
    case 'schedule': return supabase.rpc('schedule_training_session', { p_week: a.week, p_starts_at: a.startsAt });
    case 'teach': return supabase.rpc('record_training_session', { p_week: a.week, p_present: a.present });
    case 'session': return supabase.rpc('mark_training_session', { p_enrollment: a.id, p_week: a.week, p_state: a.state });
    case 'review': return supabase.rpc('review_training_work', { p_enrollment: a.id, p_week: a.week, p_accept: a.accept, p_feedback: a.feedback });
    case 'availability': return supabase.rpc('set_training_availability', { p_region: a.region, p_time_zone: a.timeZone, p_windows: a.windows });
    case 'help': return supabase.rpc('ask_training_help', { p_topic: a.topic, p_note: a.note });
  }
}

/** The learner's training. In the dev preview it is a sample held in memory and nothing is sent. */
export function useTraining(preview: TrainingRole | null) {
  const [state, setState] = useState<TrainingState | null>(() => (preview ? sampleTraining(preview) : null));
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (preview) return;
    const { data, error: failed } = await supabase.rpc('my_training');
    if (failed) setError(trainingError(failed, NOT_LOADED));
    else {
      setError('');
      setState(data as unknown as TrainingState);
    }
  }, [preview]);

  useEffect(() => {
    void load();
  }, [load]);

  const run: Run = useCallback(
    async (action) => {
      if (preview) {
        setState((s) => s && applyInMemory(s, action, new Date().toISOString()));
        return { ok: true };
      }
      const { data, error: failed } = await send(action);
      if (failed) return { ok: false, message: trainingError(failed) };
      // A tick changes one thing we already know, so there is nothing to fetch.
      if (action.type === 'item') setState((s) => s && applyInMemory(s, action, new Date().toISOString()));
      else await load();
      return { ok: true, quiz: action.type === 'quiz' ? (data as unknown as QuizResult) : undefined };
    },
    [load, preview],
  );

  return { state, error, run, reload: load };
}
