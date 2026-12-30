import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookOpen, Check, Clipboard, Search, ShieldCheck } from 'lucide-react';
import { BUILD_CATEGORY_ID, CATEGORIES, PROMPTS, categoryFromParam, filterPrompts } from './prompts/library';

/**
 * /learn — the prompt library (#82): ready-to-copy prompts for everyday nonprofit work,
 * by category. Free for every signed-in member; lessons sit behind membership.
 */
export default function PromptLibrary() {
  const [query, setQuery] = useState('');
  // `/learn?category=build` opens on one category: the volunteer sprint page links here (#140).
  const [params] = useSearchParams();
  const [categoryId, setCategoryId] = useState<string | null>(() => categoryFromParam(params.get('category')));
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const shown = filterPrompts(PROMPTS, query, categoryId);
  const categoryTitle = new Map(CATEGORIES.map((c) => [c.id, c.title]));

  const copy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard blocked: the prompt stays selectable.
    }
  };

  const pill = (active: boolean) =>
    `px-3 py-2 min-h-11 rounded-full border text-xs font-bold ${active ? 'bg-dssg-blue text-white border-dssg-blue' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'}`;

  return (
    <div className="bg-bg-base min-h-screen">
      <div className="max-w-4xl mx-auto px-4 py-10 space-y-6">
        <header>
          <p className="text-xs font-bold uppercase tracking-widest text-dssg-orange">Prompt Library</p>
          <h1 className="text-3xl font-display font-bold text-dssg-blue tracking-tight mt-1">
            {categoryId === BUILD_CATEGORY_ID ? 'Prompts for building a hackathon project' : 'Prompts for everyday nonprofit work'}
          </h1>
          <p className="text-slate-600 mt-2 text-sm leading-relaxed">
            Copy a prompt into your organization’s AI tool, replace the parts in [brackets], and check the answer
            before it goes anywhere.
          </p>
        </header>

        <div className="flex gap-3 bg-white border border-slate-200 rounded-2xl p-4">
          <ShieldCheck className="text-emerald-600 shrink-0" size={20} aria-hidden="true" />
          <p className="text-sm text-slate-600 leading-relaxed">
            <strong className="text-slate-900">Protect the people you serve.</strong> Never paste names, contact
            details or records of clients, donors or volunteers into an AI tool.
          </p>
        </div>

        <label className="flex items-center gap-2 bg-white border-2 border-slate-200 rounded-xl px-3 min-h-11">
          <Search size={16} className="text-slate-400" aria-hidden="true" />
          <span className="sr-only">Search prompts</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search, e.g. thank-you, budget, newsletter"
            className="flex-1 py-2 text-sm outline-none bg-transparent"
          />
        </label>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
          <button type="button" aria-pressed={categoryId === null} onClick={() => setCategoryId(null)} className={pill(categoryId === null)}>
            All
          </button>
          {CATEGORIES.map((c) => (
            <button key={c.id} type="button" aria-pressed={categoryId === c.id} onClick={() => setCategoryId(c.id)} className={pill(categoryId === c.id)}>
              {c.title}
            </button>
          ))}
        </div>

        <p className="text-xs text-slate-500" aria-live="polite">{shown.length} prompts</p>

        <ul className="space-y-4">
          {shown.map((x) => (
            <li key={x.id} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-dssg-orange">{categoryTitle.get(x.category)}</p>
                <h2 className="text-base font-bold text-slate-900">{x.title}</h2>
                <p className="text-sm text-slate-600">{x.useWhen}</p>
              </div>
              <pre className="whitespace-pre-wrap break-words text-sm bg-slate-50 border border-slate-200 rounded-xl p-4 text-slate-800 font-mono">{x.prompt}</pre>
              <p className="text-sm text-slate-600"><strong className="text-slate-900">Before you use it:</strong> {x.check}</p>
              <button
                type="button"
                onClick={() => void copy(x.id, x.prompt)}
                className="inline-flex items-center gap-2 py-2.5 px-4 min-h-11 rounded-xl border-2 border-slate-200 text-sm font-bold text-slate-700 hover:border-slate-300"
              >
                {copiedId === x.id ? <Check size={16} aria-hidden="true" /> : <Clipboard size={16} aria-hidden="true" />}
                {copiedId === x.id ? 'Copied' : 'Copy prompt'}
              </button>
            </li>
          ))}
        </ul>
        {shown.length === 0 && <p className="text-sm text-slate-500">No prompts match. Try another word.</p>}

        <Link to="/learn/lessons" className="flex items-center gap-3 bg-white border border-slate-200 rounded-2xl p-4 hover:border-dssg-blue transition-colors">
          <BookOpen className="text-dssg-orange shrink-0" size={20} aria-hidden="true" />
          <span className="text-sm text-slate-600">
            <strong className="block text-slate-900">Lessons (available with membership)</strong>
            Short lessons that show how to use these prompts well, with badges and certificates.
          </span>
        </Link>
      </div>
    </div>
  );
}
