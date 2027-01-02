import { stageProgress } from '../../lib/mission';
import { SPRINT_STAGES } from '../../lib/volunteerSprint';

interface Props {
  done: Record<string, boolean>;
  /** The stage the clock is in. */
  current: number;
  /** The stage whose checkpoints are on screen. */
  shown: number;
  onShow: (stage: number) => void;
}

/**
 * The five stages of the sprint (#108): where the team is, what is cleared, and a way back to a
 * checkpoint the clock has moved past.
 */
export default function StageMap({ done, current, shown, onShow }: Props) {
  const progress = stageProgress(done);
  const cleared = progress.reduce((sum, p) => sum + p.done, 0);
  const total = progress.reduce((sum, p) => sum + p.total, 0);
  return (
    <div className="relative z-10 mt-4">
      <p className="text-sm mb-2" role="status">
        {cleared} of {total} checkpoints cleared
      </p>
      <ol className="grid grid-cols-5 gap-1.5" aria-label="Sprint stages">
        {SPRINT_STAGES.map((stage, i) => {
          const p = progress[i];
          const complete = p.done === p.total;
          return (
            <li key={stage.name}>
              <button
                type="button"
                className={`mission-stage${complete ? ' is-cleared' : ''}`}
                aria-pressed={shown === i}
                aria-current={current === i ? 'step' : undefined}
                aria-label={`${stage.name}: ${p.done} of ${p.total} cleared${current === i ? ', current stage' : ''}`}
                onClick={() => onShow(i)}
              >
                <span className="mission-stage-name">{stage.name}</span>
                <span>{complete ? '✓' : `${p.done}/${p.total}`}</span>
                <span className="mission-stage-now">{current === i ? 'Now' : '\u00a0'}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
