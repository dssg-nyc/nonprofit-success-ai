import { radarPoint, radarPolygon, scoreFraction } from './radar';

const SIZE = 280;
const CENTRE = SIZE / 2;
const RADIUS = 88;
const LEVELS = [1, 2, 3];

/**
 * The five CSA scores as a radar. The scorecard beside it carries the same numbers as
 * text, so the chart is described for assistive tech by its label and not its only source.
 */
export function MaturityRadar({ dimensions }: { dimensions: { label: string; score: number }[] }) {
  const count = dimensions.length;
  const summary = dimensions.map((d) => `${d.label} ${d.score} of 3`).join(', ');
  return (
    <svg
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      role="img"
      aria-label={`Maturity radar: ${summary}`}
      className="w-full max-w-[320px] mx-auto"
    >
      {LEVELS.map((level) => (
        <polygon
          key={level}
          points={radarPolygon(dimensions.map(() => level), RADIUS, CENTRE)}
          className="fill-none stroke-slate-200"
          strokeWidth={1}
        />
      ))}
      {dimensions.map((d, i) => {
        const edge = radarPoint(i, count, 1, RADIUS, CENTRE);
        const label = radarPoint(i, count, 1.28, RADIUS, CENTRE);
        return (
          <g key={d.label}>
            <line x1={CENTRE} y1={CENTRE} x2={edge.x} y2={edge.y} className="stroke-slate-200" strokeWidth={1} />
            <text
              x={label.x}
              y={label.y}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-slate-500 text-[9px] font-bold uppercase"
            >
              {d.label}
            </text>
          </g>
        );
      })}
      <polygon
        points={radarPolygon(dimensions.map((d) => d.score), RADIUS, CENTRE)}
        className="fill-dssg-blue/15 stroke-dssg-blue"
        strokeWidth={2}
        strokeLinejoin="round"
      />
      {dimensions.map((d, i) => {
        const p = radarPoint(i, count, scoreFraction(d.score), RADIUS, CENTRE);
        return <circle key={d.label} cx={p.x} cy={p.y} r={3.5} className="fill-dssg-blue" />;
      })}
    </svg>
  );
}
