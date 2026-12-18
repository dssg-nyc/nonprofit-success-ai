/** A small circular progress ring, e.g. "2 of 3 quests". Decorative: the label carries the meaning. */
export default function ProgressRing({ done, total, size = 44 }: { done: number; total: number; size?: number }) {
  const stroke = 5;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const fraction = total ? done / total : 0;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" className="shrink-0 -rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-slate-100" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - fraction)}
        className={`${done === total && total > 0 ? 'stroke-emerald-500' : 'stroke-dssg-orange'} motion-safe:transition-all motion-safe:duration-500`}
      />
    </svg>
  );
}
