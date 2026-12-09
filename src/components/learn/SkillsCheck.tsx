import { useState } from 'react';
import { ROLES, TIME_DRAINS, TOOLS, type LearningProfile, type Role, type TimeDrain, type ToolId } from './path';

/** The three-question skills check (#82, phase 2). Answers order the member's tracks. */
export default function SkillsCheck({
  initial,
  onSave,
  onCancel,
}: {
  initial: LearningProfile | null;
  onSave: (profile: LearningProfile) => Promise<boolean>;
  onCancel?: () => void;
}) {
  const [role, setRole] = useState<Role | ''>(initial?.role ?? '');
  const [tools, setTools] = useState<ToolId[]>(initial?.tools ?? []);
  const [timeDrain, setTimeDrain] = useState<TimeDrain | ''>(initial?.timeDrain ?? '');
  const [saving, setSaving] = useState(false);

  const toggleTool = (id: ToolId) =>
    setTools((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!role || !timeDrain) return;
    setSaving(true);
    await onSave({ role, tools, timeDrain });
    setSaving(false);
  };

  const chip = (selected: boolean) =>
    `px-3 py-2 min-h-11 rounded-xl border-2 text-sm font-medium text-left transition-colors ${
      selected ? 'border-dssg-blue bg-dssg-blue/5 text-dssg-blue' : 'border-slate-200 text-slate-700 hover:border-slate-300'
    }`;

  return (
    <form onSubmit={(e) => void submit(e)} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-5" aria-labelledby="skills-check-heading">
      <div>
        <h2 id="skills-check-heading" className="text-lg font-display font-bold text-dssg-blue">Find your starting point</h2>
        <p className="text-sm text-slate-600 mt-1">Three quick questions. We use your answers only to order your lessons.</p>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-bold text-slate-900 mb-2">1. What is your role?</legend>
        <div className="grid sm:grid-cols-2 gap-2">
          {ROLES.map((r) => (
            <button key={r.id} type="button" aria-pressed={role === r.id} onClick={() => setRole(r.id)} className={chip(role === r.id)}>
              {r.label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-bold text-slate-900 mb-2">2. Which tools do you use most? (pick any)</legend>
        <div className="grid sm:grid-cols-2 gap-2">
          {TOOLS.map((t) => (
            <button key={t.id} type="button" aria-pressed={tools.includes(t.id)} onClick={() => toggleTool(t.id)} className={chip(tools.includes(t.id))}>
              {t.label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-bold text-slate-900 mb-2">3. What takes most of your time?</legend>
        <div className="grid sm:grid-cols-2 gap-2">
          {TIME_DRAINS.map((d) => (
            <button key={d.id} type="button" aria-pressed={timeDrain === d.id} onClick={() => setTimeDrain(d.id)} className={chip(timeDrain === d.id)}>
              {d.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={!role || !timeDrain || saving}
          className="py-3 px-5 min-h-11 bg-dssg-blue text-white rounded-xl text-sm font-bold hover:bg-dssg-blue-light disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Show my path'}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="py-3 px-4 min-h-11 text-sm font-bold text-slate-500 hover:text-slate-700">
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
