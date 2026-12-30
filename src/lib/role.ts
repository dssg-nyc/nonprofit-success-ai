// The signed-in user's role lookup, kept free of the browser client (whose import fails
// fast without VITE_SUPABASE_*) so the error handling is unit-testable.

export type AppRole = 'client' | 'admin';

/**
 * Role known (`null` = no profile row) versus the lookup itself failing. The two must not
 * share a value: a network or RLS error read as "no role" silently demotes staff to the
 * partner view.
 */
export type RoleResult =
  | {status: 'ok'; role: AppRole | null}
  | {status: 'error'};

type RoleQuery = () => PromiseLike<{data: {role: string} | null; error: unknown}>;

export async function fetchRoleWith(query: RoleQuery): Promise<RoleResult> {
  try {
    const {data, error} = await query();
    if (error) return {status: 'error'};
    if (!data) return {status: 'ok', role: null};
    return {status: 'ok', role: data.role === 'admin' ? 'admin' : data.role === 'client' ? 'client' : null};
  } catch {
    return {status: 'error'};
  }
}
