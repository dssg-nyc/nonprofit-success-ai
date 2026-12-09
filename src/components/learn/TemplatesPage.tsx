import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Check, Clipboard, Search } from 'lucide-react';
import { TRACKS } from './content';
import { allTemplates, filterTemplates } from './templates';

/** /learn/templates — every lesson prompt, searchable, with a track filter (#82, phase 2). */
export default function TemplatesPage() {
  const templates = useMemo(() => allTemplates(), []);
  const [query, setQuery] = useState('');
  const [trackId, setTrackId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const shown = filterTemplates(templates, query, trackId);

  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Clipboard blocked: the prompt stays selectable.
    }
  };

  const pill = (active: boolean) =>
    `px-3 py-2 min-h-11 rounded-full border text-xs font-bold ${active ? 'bg-dssg-blue text-white border-dssg-blue' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'}`;

  return (
    <div className="bg-bg-base min-h-screen">
      <div className="max-w-3xl mx-auto px-4 py-8 space-y-5">
        <Link to="/learn" className="inline-flex items-center gap-1 py-2 text-sm font-bold text-slate-500 hover:text-dssg-blue">
          <ArrowLeft size={16} aria-hidden="true" /> Learning Hub
        </Link>
        <header>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-dssg-blue tracking-tight">Prompt templates</h1>
          <p className="text-sm text-slate-600 mt-2">
            Copy a prompt into your organization’s AI tool and replace the parts in [brackets]. Never paste names or
            records of clients, donors or volunteers.
          </p>
        </header>

        <label className="flex items-center gap-2 bg-white border-2 border-slate-200 rounded-xl px-3 min-h-11">
          <Search size={16} className="text-slate-400" aria-hidden="true" />
          <span className="sr-only">Search templates</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search, e.g. thank-you, budget, schedule"
            className="flex-1 py-2 text-sm outline-none bg-transparent"
          />
        </label>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by track">
          <button type="button" aria-pressed={trackId === null} onClick={() => setTrackId(null)} className={pill(trackId === null)}>
            All
          </button>
          {TRACKS.map((t) => (
            <button key={t.id} type="button" aria-pressed={trackId === t.id} onClick={() => setTrackId(t.id)} className={pill(trackId === t.id)}>
              {t.title}
            </button>
          ))}
        </div>

        <p className="text-xs text-slate-500" aria-live="polite">{shown.length} templates</p>

        <ul className="space-y-4">
          {shown.map((t) => {
            const key = `${t.trackId}/${t.lessonId}`;
            return (
              <li key={key} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-dssg-orange">{t.trackTitle}</p>
                  <Link to={`/learn/${key}`} className="text-base font-bold text-slate-900 hover:text-dssg-blue">{t.title}</Link>
                </div>
                <pre className="whitespace-pre-wrap break-words text-sm bg-slate-50 border border-slate-200 rounded-xl p-4 text-slate-800 font-mono">
                  {t.prompt}
                </pre>
                <button
                  type="button"
                  onClick={() => void copy(key, t.prompt)}
                  className="inline-flex items-center gap-2 py-2.5 px-4 min-h-11 rounded-xl border-2 border-slate-200 text-sm font-bold text-slate-700 hover:border-slate-300"
                >
                  {copiedKey === key ? <Check size={16} aria-hidden="true" /> : <Clipboard size={16} aria-hidden="true" />}
                  {copiedKey === key ? 'Copied' : 'Copy prompt'}
                </button>
              </li>
            );
          })}
        </ul>
        {shown.length === 0 && <p className="text-sm text-slate-500">No templates match. Try another word.</p>}
      </div>
    </div>
  );
}
