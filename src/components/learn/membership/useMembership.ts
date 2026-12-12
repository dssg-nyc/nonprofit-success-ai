import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { isActiveMembership } from './membership';

/**
 * Whether this member can open lessons (#82): an active row in learning_memberships
 * (0011_learning_membership, own row under RLS), or staff. A failed read counts as no
 * membership; the prompt library stays free either way.
 */
export function useMembership(userId: string | null | undefined, isStaff = false): { loading: boolean; active: boolean } {
  const [loading, setLoading] = useState(Boolean(userId) && !isStaff);
  const [active, setActive] = useState(isStaff);

  useEffect(() => {
    if (isStaff) {
      setActive(true);
      setLoading(false);
      return;
    }
    if (!userId) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    void (async () => {
      const { data } = await supabase
        .from('learning_memberships')
        .select('status, expires_at')
        .eq('user_id', userId)
        .maybeSingle();
      if (cancelled) return;
      setActive(isActiveMembership(data));
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, isStaff]);

  return { loading, active };
}
