import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { lessonKey, parseProfile, type LearningProfile } from './path';

/**
 * A member's Learning Hub state (#82, phase 2): completed lessons, minutes saved and the
 * skills-check profile, read and written straight to Supabase under RLS (0009_learning:
 * own rows only). A failed load leaves an empty state, so the lessons still work.
 */
export interface LearningState {
  loading: boolean;
  completed: ReadonlySet<string>;
  minutesSaved: number;
  profile: LearningProfile | null;
  error: string | null;
  markComplete: (trackId: string, lessonId: string, minutesSaved?: number | null) => Promise<boolean>;
  saveProfile: (profile: LearningProfile) => Promise<boolean>;
}

export function useLearning(userId: string | null | undefined): LearningState {
  const [loading, setLoading] = useState(Boolean(userId));
  const [completed, setCompleted] = useState<ReadonlySet<string>>(new Set());
  const [minutesByLesson, setMinutesByLesson] = useState<Record<string, number>>({});
  const [profile, setProfile] = useState<LearningProfile | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    void (async () => {
      const [progress, prof] = await Promise.all([
        supabase.from('lesson_progress').select('track_id, lesson_id, minutes_saved').eq('user_id', userId),
        supabase.from('learning_profiles').select('role, tools, time_drain').eq('user_id', userId).maybeSingle(),
      ]);
      if (cancelled) return;
      if (progress.error || prof.error) setError('Your progress could not be loaded.');
      const rows = progress.data ?? [];
      setCompleted(new Set(rows.map((r) => lessonKey(r.track_id, r.lesson_id))));
      setMinutesByLesson(
        Object.fromEntries(rows.map((r) => [lessonKey(r.track_id, r.lesson_id), r.minutes_saved ?? 0])),
      );
      setProfile(parseProfile(prof.data ?? null));
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const markComplete = useCallback(
    async (trackId: string, lessonId: string, minutesSaved?: number | null) => {
      if (!userId) return false;
      const minutes =
        minutesSaved == null || !Number.isFinite(minutesSaved) ? null : Math.max(0, Math.min(6000, Math.round(minutesSaved)));
      const { error: err } = await supabase
        .from('lesson_progress')
        .upsert(
          { user_id: userId, track_id: trackId, lesson_id: lessonId, minutes_saved: minutes },
          { onConflict: 'user_id,track_id,lesson_id' },
        );
      if (err) {
        setError('That lesson could not be saved. Try again.');
        return false;
      }
      const key = lessonKey(trackId, lessonId);
      setCompleted((prev) => new Set(prev).add(key));
      setMinutesByLesson((prev) => ({ ...prev, [key]: minutes ?? 0 }));
      setError(null);
      return true;
    },
    [userId],
  );

  const saveProfile = useCallback(
    async (next: LearningProfile) => {
      if (!userId) return false;
      const { error: err } = await supabase.from('learning_profiles').upsert(
        { user_id: userId, role: next.role, tools: next.tools, time_drain: next.timeDrain, updated_at: new Date().toISOString() },
        { onConflict: 'user_id' },
      );
      if (err) {
        setError('Your answers could not be saved. Try again.');
        return false;
      }
      setProfile(next);
      setError(null);
      return true;
    },
    [userId],
  );

  const minutesSaved = Object.values(minutesByLesson).reduce((a, b) => a + b, 0);
  return { loading, completed, minutesSaved, profile, error, markComplete, saveProfile };
}
