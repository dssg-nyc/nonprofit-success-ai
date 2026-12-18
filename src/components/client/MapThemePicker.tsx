import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { MAP_THEMES, mapThemeInfo, type MapTheme } from './mapTheme';

/** A tiny picture of each map style for the menu. Decorative. */
function Thumb({ theme }: { theme: MapTheme }) {
  if (theme === 'subway') {
    return (
      <span className="relative block w-20 h-14 shrink-0 rounded-lg overflow-hidden bg-neon-night" aria-hidden="true">
        <span className="absolute left-[18px] top-1.5 bottom-1.5 w-1.5 rounded bg-[linear-gradient(#F47E2D_66%,#1E4A8F_66%)] shadow-[0_0_6px_#F47E2D]" />
        {[6, 22, 38].map((top, i) => (
          <span
            key={top}
            className={`absolute left-[14px] w-3.5 h-3.5 rounded-full bg-neon-night border-[3px] ${i < 2 ? 'border-neon-green' : 'border-neon-dim'}`}
            style={{ top }}
          />
        ))}
        {[9, 25, 41].map((top, i) => (
          <span key={top} className={`absolute left-9 h-1.5 rounded ${i < 2 ? 'bg-white/80' : 'bg-neon-dim'}`} style={{ top, width: 30 - i * 4 }} />
        ))}
      </span>
    );
  }
  return (
    <span className="relative block w-20 h-14 shrink-0 rounded-lg overflow-hidden bg-neon-night" aria-hidden="true">
      <svg width="80" height="56" className="absolute inset-0">
        <path d="M14 12 C40 12, 66 18, 62 30 C58 42, 20 36, 22 46" fill="none" stroke="#4C9BFF" strokeWidth="1.5" strokeDasharray="2 3" />
      </svg>
      <span className="absolute left-1.5 top-1.5 w-3.5 h-3.5 rounded-full bg-[radial-gradient(circle_at_35%_30%,#A7F3D0,#2F6B52_70%)]" />
      <span className="absolute left-[54px] top-[22px] w-4 h-4 rounded-full bg-[radial-gradient(circle_at_35%_30%,#FDD5B1,#F47E2D_55%,#C9530E)] shadow-[0_0_8px_#F47E2D]" />
      <span className="absolute left-3.5 top-[38px] w-3.5 h-3.5 rounded-full bg-[radial-gradient(circle_at_35%_30%,#5B7DB8,#1E3A6E_70%)]" />
    </span>
  );
}

/**
 * Choose how the journey map looks (#91). A menu button at the top of the journey hero.
 * Closes on Escape, on a click outside, or once a style is picked.
 */
export default function MapThemePicker({ theme, onChange }: { theme: MapTheme; onChange: (theme: MapTheme) => void }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const firstItem = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    firstItem.current?.focus();
    const onDown = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={wrap} className="relative">
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-2 min-h-11 px-3 rounded-xl bg-white/10 border border-white/30 text-xs font-bold text-white hover:border-neon-sand"
      >
        <span className="text-neon-sand">Map:</span> {mapThemeInfo(theme).label}
        <ChevronDown size={14} aria-hidden="true" className={open ? 'rotate-180' : ''} />
      </button>
      {open && (
        <div
          role="menu"
          aria-label="Map style"
          className="absolute right-0 top-full mt-2 w-[min(20rem,calc(100vw-3rem))] z-50 bg-[#FFFDF8] rounded-xl border border-border-mute shadow-2xl overflow-hidden text-left"
        >
          <p className="m-0 px-4 pt-3 pb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">Choose your map style</p>
          {MAP_THEMES.map((t, i) => {
            const on = t.id === theme;
            return (
              <button
                key={t.id}
                ref={i === 0 ? firstItem : undefined}
                type="button"
                role="menuitemradio"
                aria-checked={on}
                onClick={() => {
                  onChange(t.id);
                  setOpen(false);
                  button.current?.focus();
                }}
                className={`w-full flex items-center gap-3 px-4 py-2.5 border-l-4 text-left hover:bg-orange-50 focus:bg-orange-50 focus:outline-none ${
                  on ? 'bg-orange-50 border-dssg-orange' : 'border-transparent'
                }`}
              >
                <Thumb theme={t.id} />
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-bold text-dssg-blue">{t.label}</span>
                  <span className="block text-xs text-slate-600 leading-snug">{t.blurb}</span>
                </span>
                <span
                  className={`w-5 h-5 shrink-0 rounded-full border-2 flex items-center justify-center ${
                    on ? 'bg-dssg-blue border-dssg-blue text-white' : 'border-slate-300'
                  }`}
                  aria-hidden="true"
                >
                  {on && <Check size={12} strokeWidth={3} />}
                </span>
              </button>
            );
          })}
          <p className="m-0 px-4 py-2.5 text-xs text-slate-500 border-t border-border-mute">
            Remembered on this device. Your progress is the same in every style.
          </p>
        </div>
      )}
    </div>
  );
}
