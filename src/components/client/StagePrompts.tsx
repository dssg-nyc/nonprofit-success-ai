import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { BookOpen, Check, Copy } from 'lucide-react';
import type { ClientJourneyStepId } from '../../lib/clientJourney';
import { promptsForStep } from './stagePromptMap';

/** "Learn while you wait" (#90): two free prompts that fit this stage, ready to copy. */
export default function StagePrompts({ stepId }: { stepId: ClientJourneyStepId }) {
  const prompts = promptsForStep(stepId);
  const [copied, setCopied] = useState<string | null>(null);
  if (prompts.length === 0) return null;

  const copy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      window.setTimeout(() => setCopied(null), 2000);
    } catch {
      // Clipboard blocked: the prompt stays readable in the library.
    }
  };

  return (
    <section aria-label="Learn while you wait" className="space-y-3">
      <div className="flex items-center gap-2">
        <BookOpen size={18} className="text-dssg-orange" aria-hidden="true" />
        <h2 className="m-0 font-sans text-base font-bold text-slate-900">Learn while you wait</h2>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        {prompts.map((p, i) => (
          <motion.article
            key={p.id}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ delay: i * 0.08 }}
            className="t-card bg-white border border-slate-200 rounded-2xl p-4 flex flex-col"
          >
            <h3 className="font-bold text-sm text-slate-900">{p.title}</h3>
            <p className="text-xs text-slate-500 mt-1 flex-1">{p.useWhen}</p>
            <button
              type="button"
              onClick={() => void copy(p.id, p.prompt)}
              className="mt-3 self-start inline-flex items-center gap-1.5 min-h-11 px-3 rounded-xl border border-slate-200 text-xs font-bold text-dssg-blue hover:border-dssg-blue"
            >
              {copied === p.id ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
              {copied === p.id ? 'Copied' : 'Copy prompt'}
            </button>
          </motion.article>
        ))}
      </div>
      <Link to="/learn" className="inline-block text-xs font-bold text-dssg-blue hover:underline">
        Browse all 50 free prompts
      </Link>
    </section>
  );
}
