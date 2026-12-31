import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { SAMPLE_HOME_REGION, SAMPLE_REGIONS, type SampleRegion } from '../../lib/trainingSample';
import { supabase } from '../../lib/supabase';
import { liveRegions, type NetworkRow } from '../../lib/trainingNetwork';
import type { TrainingRole } from '../../lib/trainingGate';
import { CountUp, Switch } from './ui';

/**
 * Where you belong (#124): the same sample network as a map and as a graph, drawn in the
 * journey map's night panel, grid and colors. Your squad shows as people; everyone else is a
 * count, so no one outside your squad is identified. Lines draw themselves, light travels
 * along them, and picking a region opens its numbers.
 */

/** Dots drawn for your squad. A picture, not a head count. */
const SQUAD_SIZE = 6;
const W = 1000;
const H = 560;
const GRID: CSSProperties = {
  backgroundImage:
    'linear-gradient(rgba(76,155,255,0.10) 1px, transparent 1px), linear-gradient(90deg, rgba(76,155,255,0.10) 1px, transparent 1px)',
  backgroundSize: '44px 44px',
};

// A rough outline of the lower 48 states, as longitude and latitude. For orientation only.
const OUTLINE: [number, number][] = [
  [-124.7, 48.4], [-122.8, 49], [-95.2, 49], [-94.6, 48.7], [-89.6, 48], [-92, 46.7], [-87.5, 46.5], [-84.7, 46], [-87, 45], [-87.8, 43], [-87.4, 41.7],
  [-86.3, 42], [-86.4, 43.8], [-85, 45.7], [-83.4, 45], [-83.8, 43.7], [-82.5, 43], [-83.2, 41.8], [-81.5, 41.6], [-79, 42.7], [-79, 43.3], [-76.3, 43.5],
  [-75, 45], [-71.4, 45], [-70.3, 46.2], [-69.2, 47.4], [-68, 47.2], [-67.8, 45.7], [-67, 44.8], [-69, 44], [-70.6, 43], [-70.7, 41.9], [-71.3, 41.5],
  [-73.8, 40.7], [-74, 39.7], [-75.2, 38.8], [-75.9, 37], [-75.6, 35.2], [-77.8, 34], [-79.3, 33], [-81.2, 31.7], [-81.4, 30.3], [-80.1, 27], [-80.4, 25.3],
  [-81.7, 26], [-82.8, 28], [-83.8, 29.9], [-85.3, 29.7], [-87.5, 30.3], [-89.3, 30.3], [-89.2, 29.1], [-91.2, 29.3], [-94, 29.7], [-95.5, 28.8],
  [-97.3, 27.5], [-97.2, 25.9], [-99.2, 26.5], [-101, 29.5], [-102.6, 29.7], [-103.2, 29], [-104.6, 29.7], [-106.5, 31.8], [-108.2, 31.3], [-111, 31.3],
  [-114.8, 32.5], [-117.1, 32.5], [-118.4, 33.8], [-120.6, 34.5], [-121.9, 36.6], [-122.5, 37.8], [-123.8, 39.3], [-124.3, 40.4], [-124.1, 43], [-124, 46.2],
];
const project = (lon: number, lat: number) => ({ x: 40 + (lon + 125) * 0.79 * 20, y: 35 + (49.2 - lat) * 20 });

type Kind = 'chapter' | 'fellow' | 'associate' | 'volunteer';
const COLOR: Record<Kind, string> = { chapter: '#4C9BFF', fellow: '#F47E2D', associate: '#F9B27A', volunteer: '#4FBF8B' };

/** Each kind has its own shape as well as its own color. */
function Mark({ kind, x, y, size, count }: { kind: Kind; x: number; y: number; size: number; count?: number }) {
  const common = { fill: '#001A44', stroke: COLOR[kind], strokeWidth: 3, style: { filter: `drop-shadow(0 0 6px ${COLOR[kind]})` } };
  return (
    <motion.g initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 15, delay: 0.3 + (x % 300) / 500 }} style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
      {kind === 'chapter' && <rect x={x - size * 0.75} y={y - size * 0.75} width={size * 1.5} height={size * 1.5} transform={`rotate(45 ${x} ${y})`} {...common} />}
      {kind === 'volunteer' && <rect x={x - size} y={y - size} width={size * 2} height={size * 2} rx={3} {...common} />}
      {(kind === 'fellow' || kind === 'associate') && <circle cx={x} cy={y} r={size} {...common} />}
      {count !== undefined && <Text x={x} y={y + 7} size={22} fill="#fff">{count}</Text>}
    </motion.g>
  );
}

function Text({ x, y, size = 24, fill = '#C7D4EA', children }: { x: number; y: number; size?: number; fill?: string; children: ReactNode }) {
  return <text x={x} y={y} fontSize={size} fill={fill} textAnchor="middle" className="font-pixel uppercase">{children}</text>;
}

function You({ x, y }: { x: number; y: number }) {
  return (
    <motion.g animate={{ y: [0, -7, 0] }} transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}>
      <rect x={x - 24} y={y - 21} width={48} height={24} fill="#F9B27A" />
      <Text x={x} y={y - 3} size={22} fill="#00122E">You</Text>
    </motion.g>
  );
}

const around = (cx: number, cy: number, r: number, i: number, n: number, from = 0, sweep = Math.PI * 2) => {
  const a = from + (sweep * i) / (sweep >= Math.PI * 2 ? n : Math.max(1, n - 1));
  return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
};

function Lines({ from, to }: { from: { x: number; y: number }; to: { x: number; y: number } }) {
  const reduce = useReducedMotion();
  const d = `M${from.x} ${from.y}L${to.x} ${to.y}`;
  const seconds = Math.max(1.6, Math.hypot(to.x - from.x, to.y - from.y) / 110);
  return (
    <g>
      <motion.path d={d} fill="none" stroke="#4C9BFF" strokeOpacity={0.55} strokeWidth={2} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, ease: 'easeOut' }} />
      {!reduce && <circle r={3.5} fill="#FFD99B"><animateMotion dur={`${seconds}s`} begin={`${(from.x + to.y) % 2}s`} repeatCount="indefinite" path={d} /></circle>}
    </g>
  );
}

interface Pick { picked: string; onPick: (id: string) => void }
/** Where the regions come from: the cohort's real counts, or the sample when they cannot load. */
interface Net { regions: readonly SampleRegion[]; home: string; live: boolean }

/** Makes a region clickable, and usable from the keyboard. */
const choose = (r: { id: string; name: string }, { picked, onPick }: Pick) => ({
  role: 'button', tabIndex: 0, 'aria-pressed': picked === r.id, 'aria-label': `${r.name} region`, className: 'cursor-pointer focus:outline-none [&:focus-visible>circle:first-child]:stroke-white',
  onClick: () => onPick(r.id),
  onKeyDown: (e: React.KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    onPick(r.id);
  },
});

function MapPicture({ regions, home: homeId, ...pick }: Pick & Net) {
  const points = OUTLINE.map(([lon, lat]) => project(lon, lat));
  const home = regions.find((r) => r.id === homeId) ?? regions[0];
  const hub = project(home.lon, home.lat);
  return (
    <>
      <defs>
        <pattern id="map-dots" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="2.2" fill="#2B62B5" /></pattern>
      </defs>
      <motion.path d={`M${points.map((p) => `${p.x} ${p.y}`).join('L')}Z`} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.8, ease: 'easeInOut' }} fill="url(#map-dots)" stroke="#4C9BFF" strokeWidth={2.5} strokeLinejoin="round" style={{ filter: 'drop-shadow(0 0 8px rgba(76,155,255,0.6))' }} />
      {regions.filter((r) => r !== home).map((r) => <Lines key={r.id} from={hub} to={project(r.lon, r.lat)} />)}
      {regions.map((r) => {
        const p = project(r.lon, r.lat);
        return (
          <g key={r.id} {...choose(r, pick)}>
            <motion.circle cx={p.x} cy={p.y} initial={false} animate={{ r: pick.picked === r.id ? 68 : 58 }} fill="#00122E" fillOpacity={0.82} stroke={pick.picked === r.id ? '#F47E2D' : '#1E4A8F'} strokeWidth={pick.picked === r.id ? 3 : 2} />
            <Mark kind="fellow" {...around(p.x, p.y, 58, 0, 3, -Math.PI / 2 + 0.6)} size={17} count={r.fellows} />
            <Mark kind="associate" {...around(p.x, p.y, 58, 1, 3, -Math.PI / 2 + 0.6)} size={17} count={r.associates} />
            <Mark kind="volunteer" {...around(p.x, p.y, 58, 2, 3, -Math.PI / 2 + 0.6)} size={15} count={r.volunteers} />
            <Mark kind="chapter" x={p.x} y={p.y} size={14} />
            <Text x={p.x} y={p.y + 104} fill="#fff" size={26}>{r.name}</Text>
            {r === home && <You x={p.x - 20} y={p.y - 66} />}
          </g>
        );
      })}
    </>
  );
}

function GraphPicture({ role, regions, home: homeId, ...pick }: { role: TrainingRole } & Pick & Net) {
  const hub = { x: 445, y: 280 };
  const spots: Record<string, { x: number; y: number }> = { northeast: { x: 690, y: 280 }, midwest: { x: 445, y: 95 }, west: { x: 170, y: 280 }, south: { x: 445, y: 465 } };
  const fellow = { x: 815, y: 280 };
  const squad = Array.from({ length: SQUAD_SIZE }, (_, i) => ({ id: i, ...around(fellow.x, fellow.y, 125, i, SQUAD_SIZE, -1.45, 2.9) }));
  return (
    <>
      {regions.map((r) => <Lines key={r.id} from={hub} to={spots[r.id]} />)}
      {regions.map((r) => {
        const p = spots[r.id];
        const mine = r.id === homeId;
        // Other people in the region hang off its sides, away from the hub.
        const vertical = r.id === 'midwest' || r.id === 'south';
        const kinds: [Kind, number][] = [['fellow', mine ? r.fellows - 1 : r.fellows], ['associate', mine ? r.associates - SQUAD_SIZE : r.associates], ['volunteer', r.volunteers]];
        const at = kinds.map((_, i) =>
          mine ? { x: p.x - 45 + i * 45, y: p.y + (i === 1 ? 130 : 105) }
          : vertical ? { x: p.x + [-120, 120, 175][i], y: p.y + [0, -22, 32][i] }
          : { x: p.x - [75, 95, 75][i], y: p.y + [-75, 0, 75][i] });
        return (
          <g key={r.id} {...choose(r, pick)}>
            <circle cx={p.x} cy={p.y} r={34} fill="#00122E" fillOpacity={0.01} stroke={pick.picked === r.id ? '#F47E2D' : 'none'} strokeWidth={3} />
            {at.map((q, i) => <Lines key={i} from={p} to={q} />)}
            {mine && <Lines from={p} to={fellow} />}
            {at.map((q, i) => <Mark key={i} kind={kinds[i][0]} {...q} size={19} count={kinds[i][1]} />)}
            <Mark kind="chapter" {...p} size={20} />
            <Text x={p.x} y={r.id === 'south' ? p.y + 60 : p.y - 40} fill="#fff">{r.name}</Text>
          </g>
        );
      })}
      <circle {...{ cx: hub.x, cy: hub.y }} r={44} fill="#F47E2D" style={{ filter: 'drop-shadow(0 0 16px #F47E2D)' }} />
      <Text x={hub.x} y={hub.y - 2} fill="#00122E" size={23}>Data</Text>
      <Text x={hub.x} y={hub.y + 17} fill="#00122E" size={23}>Diplomats</Text>
      {squad.map((l) => <Lines key={l.id} from={fellow} to={l} />)}
      {squad.map((l) => <Mark key={l.id} kind="associate" x={l.x} y={l.y} size={12} />)}
      <Mark kind="fellow" {...fellow} size={24} />
      {role === 'fellow'
        ? <You x={fellow.x - 6} y={fellow.y - 32} />
        : <><You x={squad[2].x + 26} y={squad[2].y - 18} /><Text x={fellow.x - 4} y={fellow.y - 34} fill="#fff">Your Fellow</Text></>}
      <Text x={fellow.x + 45} y={fellow.y + 175} fill="#fff">Your squad</Text>
    </>
  );
}

const LEGEND: [Kind, string][] = [['chapter', 'Chapter region'], ['fellow', 'Fellow'], ['associate', 'Associate'], ['volunteer', 'Volunteer']];

/**
 * The cohort's real counts (migration 0023), or the sample while they load or if the database
 * cannot answer yet. Volunteers are not part of training, so they are not shown for live counts.
 */
function useNetwork(): Net {
  const [net, setNet] = useState<Net>({ regions: SAMPLE_REGIONS, home: SAMPLE_HOME_REGION, live: false });
  useEffect(() => {
    let alive = true;
    void supabase.rpc('training_network').then(({ data, error }) => {
      if (!alive || error || !data) return;
      const body = data as unknown as { home: string | null; regions: NetworkRow[] };
      const regions = liveRegions(body.regions ?? []);
      if (regions.length === 0) return;
      const home = regions.some((r) => r.id === body.home) ? body.home! : regions[0].id;
      setNet({ regions, home, live: true });
    });
    return () => { alive = false; };
  }, []);
  return net;
}

export default function NetworkView({ role }: { role: TrainingRole }) {
  const [view, setView] = useState<'map' | 'graph'>('map');
  const net = useNetwork();
  const [picked, setPicked] = useState(SAMPLE_HOME_REGION);
  useEffect(() => { setPicked(net.home); }, [net.home]);
  const scroller = useRef<HTMLDivElement>(null);
  const region = net.regions.find((r) => r.id === picked) ?? net.regions[0];
  // On a phone the picture is wider than the screen and you are on its right side.
  useEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth;
  }, [view]);
  return (
    <section aria-labelledby="network-heading" className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="m-0 text-xs font-bold uppercase tracking-widest text-dssg-orange">{`The network · ${net.live ? 'live counts' : 'sample'}`}</p>
          <h2 id="network-heading" className="m-0 text-xl font-display font-bold text-dssg-blue mt-1">Where you belong</h2>
        </div>
        <Switch label="Network view" value={view} onChange={setView} options={[{ id: 'map', label: 'Map' }, { id: 'graph', label: 'Network' }]} />
      </div>
      <div className="rounded-3xl bg-neon-night border border-[#0056B3]/50 overflow-hidden shadow-[inset_0_0_80px_rgba(0,45,114,0.8)]">
        <div ref={scroller} className="overflow-x-auto" style={GRID} tabIndex={0} role="region" aria-label="Network picture, scrolls sideways on small screens">
          <AnimatePresence mode="wait" initial={false}>
            <motion.svg key={view} initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.04 }} transition={{ duration: 0.25 }}
              viewBox={`0 0 ${W} ${H}`} className="block w-full min-w-[600px]" role="group" aria-label={view === 'map' ? 'Sample map of four chapter regions. You are in the Northeast.' : 'Sample graph: Data Diplomats links to four regions, and the Northeast links to your squad.'}>
              {view === 'map' ? <MapPicture picked={picked} onPick={setPicked} regions={net.regions} home={net.home} live={net.live} /> : <GraphPicture role={role} picked={picked} onPick={setPicked} regions={net.regions} home={net.home} live={net.live} />}
            </motion.svg>
          </AnimatePresence>
        </div>
        <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1 px-5 py-4 border-t border-neon-dim" aria-live="polite">
          <motion.p key={picked} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="m-0 font-display font-bold text-white text-lg">{region.name}</motion.p>
          <p className="m-0 text-sm text-neon-ink"><CountUp value={region.fellows} /> Fellows, <CountUp value={region.associates} /> Associates{net.live ? '' : <>, <CountUp value={region.volunteers} /> volunteers</>}</p>
        </div>
        <ul className="flex flex-wrap gap-x-6 gap-y-2 px-5 py-4 border-t border-neon-dim">
          {LEGEND.filter(([kind]) => !(net.live && kind === 'volunteer')).map(([kind, label]) => (
            <li key={kind} className="flex items-center gap-2 font-pixel text-lg leading-none uppercase text-neon-ink">
              <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><Mark kind={kind} x={11} y={11} size={7} /></svg>
              {label}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** The same numbers as a table, for anyone who would rather read than look. */
export function NetworkTable() {
  const net = useNetwork();
  return (
    <section aria-labelledby="regions-heading" className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
      <h2 id="regions-heading" className="m-0 text-base font-bold text-dssg-blue">By region</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-500">
              <th className="py-2 pr-3 font-bold">Region</th>
              {['Fellows', 'Associates', ...(net.live ? [] : ['Volunteers'])].map((h) => <th key={h} className="py-2 pl-2 font-bold text-right">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {net.regions.map((r) => (
              <tr key={r.id} className="border-t border-slate-100">
                <td className="py-2 pr-3 text-slate-900">{r.name}{r.id === net.home && <span className="ml-2 text-xs font-bold text-dssg-orange">You</span>}</td>
                {[r.fellows, r.associates, ...(net.live ? [] : [r.volunteers])].map((n, i) => <td key={i} className="py-2 pl-2 text-right tabular-nums">{n}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="m-0 text-xs text-slate-500">{net.live ? 'Counts for your cohort by region. You see names only inside your own squad.' : 'Sample numbers for four made-up regions, not your cohort. You see names only inside your own squad.'}</p>
    </section>
  );
}
