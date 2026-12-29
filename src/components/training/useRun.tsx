import { useState } from 'react';
import type { Run } from './useTraining';

/** One action at a time: busy while it runs, and a sentence when it is refused. */
export function useRun(run: Run) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const go: Run = async (action) => {
    setBusy(true);
    setError('');
    const result = await run(action);
    setBusy(false);
    if (result.ok === false) setError(result.message);
    return result;
  };
  return { go, busy, error: error && <p role="alert" className="m-0 text-sm font-bold text-red-600">{error}</p> };
}
