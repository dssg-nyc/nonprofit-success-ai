import { useEffect, useRef, useState, type ReactNode } from 'react';
import { animate, motion, useReducedMotion } from 'motion/react';

/** The section card from the lesson page (learn/LessonPage.tsx): icon, blue heading, body. */
export function Panel({ icon, title, children }: { icon?: ReactNode; title: string; children: ReactNode }) {
  return (
    <section className="t-card bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
      <h2 className="m-0 flex items-center gap-2 text-base font-bold text-dssg-blue">
        {icon}
        {title}
      </h2>
      {children}
    </section>
  );
}

/** The page header from the Learning Hub: pixel label, display title, one line. */
export function PageHead({ label, title, children }: { label: string; title: string; children?: ReactNode }) {
  return (
    <motion.header initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4 }}>
      <p className="m-0 text-xs font-bold uppercase tracking-widest text-dssg-orange">{label}</p>
      <h1 className="m-0 text-2xl sm:text-3xl font-display font-bold text-dssg-blue tracking-tight mt-1">{title}</h1>
      {children && <p className="m-0 text-slate-600 mt-2 text-sm leading-relaxed">{children}</p>}
    </motion.header>
  );
}

/** A number that counts up to its value. The final value is in the markup from the start. */
export function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  const shown = useRef(0);
  useEffect(() => {
    if (reduce) {
      if (ref.current) ref.current.textContent = String(value);
      return undefined;
    }
    const run = animate(shown.current, value, {
      duration: 0.9,
      onUpdate: (v) => {
        shown.current = v;
        if (ref.current) ref.current.textContent = String(Math.round(v));
      },
    });
    return () => run.stop();
  }, [value, reduce]);
  return <span ref={ref}>{value}</span>;
}

/** The stat tile from the Learning Hub impact page. */
export function Stat({ label, value, of }: { label: string; value: number; of: number }) {
  return (
    <div className="t-card bg-white border border-slate-200 rounded-2xl p-4">
      <p className="m-0 text-xs font-bold uppercase tracking-widest text-slate-400">{label}</p>
      <p className="m-0 text-3xl font-display font-bold text-dssg-blue mt-1 tabular-nums"><CountUp value={value} />/{of}</p>
      <div className="mission-track mt-2" aria-hidden="true">
        <motion.div initial={{ width: 0 }} animate={{ width: `${of ? (value / of) * 100 : 0}%` }} transition={{ duration: 0.9 }} />
      </div>
    </div>
  );
}

/** The two-way switch from the assessments queue. */
export function Switch<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly { id: T; label: string }[]; onChange: (id: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2 bg-slate-100 p-1 rounded-xl w-fit">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={o.id === value}
          onClick={() => onChange(o.id)}
          className={`px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-widest ${
            o.id === value ? 'bg-white text-dssg-blue shadow-sm' : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="m-0 text-xs text-slate-500">{children}</p>;
}

/** A step that is not open yet, and what opens it. */
export function Locked({ children }: { children: ReactNode }) {
  return (
    <section className="mission" role="status">
      <div className="mission-radar" aria-hidden="true" />
      <p className="mission-label">Locked for now</p>
      <p className="m-0 mt-2 text-lg text-white relative z-10">{children}</p>
    </section>
  );
}

export const FIELD = 'mt-1 block w-full px-4 py-3 text-sm rounded-xl border border-slate-200 bg-white text-slate-800';
export const PRIMARY = 'px-8 py-3 min-h-11 rounded-xl font-bold bg-dssg-orange text-white disabled:opacity-50';
export const SMALL = 'px-4 py-2 min-h-11 rounded-xl text-xs font-bold border border-slate-200 text-slate-700 hover:border-dssg-blue disabled:opacity-50';
export const SELECT = 'px-3 py-2 min-h-11 rounded-xl border border-slate-200 text-sm';

/** A list that saves only when asked. Arrow keys change a closed list, so saving on change would save by accident. */
export function PickAndSave({ label, value, options, placeholder, className = SELECT, disabled, onSave }: {
  label: string; value: string; options: readonly { id: string; label: string }[]; placeholder?: string; className?: string; disabled: boolean; onSave: (id: string) => Promise<unknown>;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const picked = draft ?? value;
  return (
    <span className="flex flex-wrap items-center gap-2">
      <select aria-label={label} className={className} value={picked} onChange={(e) => setDraft(e.target.value)}>
        {placeholder && <option value="" disabled>{placeholder}</option>}
        {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
      {picked !== value && <button type="button" disabled={disabled} className={SMALL} onClick={() => void onSave(picked).then(() => setDraft(null))}>Save</button>}
    </span>
  );
}
