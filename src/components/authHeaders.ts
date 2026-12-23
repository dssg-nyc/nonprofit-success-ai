import { ApiError } from '../lib/api';
import type { RequestOptions } from '../lib/api';
import { supabase } from '../lib/supabase';

/**
 * The signed-in user's bearer token as `/api` request options. Rejects with
 * `ApiError('unauthorized')` when there is no session, so a caller's error handling (or
 * `withFallback`) treats it like any other refused request.
 */
export async function bearerOptions(): Promise<RequestOptions> {
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token;
  if (!token) throw new ApiError('unauthorized', null);
  return { headers: { Authorization: `Bearer ${token}` } };
}
