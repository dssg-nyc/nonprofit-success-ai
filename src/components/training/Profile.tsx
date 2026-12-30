import type { TrainingState } from '../../lib/trainingState';
import { AvailabilityForm } from './Availability';
import type { Run } from './useTraining';
import { PageHead } from './ui';

export default function Profile({ state, preview, run }: { state: TrainingState; preview: boolean; run: Run }) {
  return (
    <>
      <PageHead label={`${state.role === 'fellow' ? 'Fellow' : 'Associate'} ${state.number} · ${state.cohort.label}`} title="When can you meet?">Your answers match you with a squad and help it pick a meeting time.</PageHead>
      <div className="bento-card p-4 sm:p-6 md:p-8">
        <AvailabilityForm state={state} preview={preview} run={run} />
      </div>
    </>
  );
}
