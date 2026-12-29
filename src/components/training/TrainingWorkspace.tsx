import React, { useState } from 'react';
import { trainingSections, type TrainingRole } from '../../lib/training';

// Phase 1 shell (#124). Placeholder content only: no roster, names, or submissions are read.
// The Network tab is part of phase 5 and is not built here.

interface Props {
  role: TrainingRole;
}

export default function TrainingWorkspace({ role }: Props) {
  const sections = trainingSections(role);
  const [current, setCurrent] = useState(sections[0].id);
  const active = sections.find((s) => s.id === current) ?? sections[0];

  return (
    <div className="mx-auto flex max-w-5xl gap-6 p-6">
      <aside aria-label="Training sections" className="w-56 shrink-0">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
          {role === 'fellow' ? 'Fellow' : 'Associate Data Diplomat'}
        </p>
        <nav>
          <ul className="space-y-1">
            {sections.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  aria-current={s.id === active.id ? 'true' : undefined}
                  onClick={() => setCurrent(s.id)}
                  className={`w-full rounded-md px-3 py-2 text-left text-sm ${
                    s.id === active.id ? 'bg-blue-50 font-semibold text-blue-700' : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  {s.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </aside>

      <main className="min-w-0 flex-1">
        <h1 className="mb-2 text-xl font-semibold">{active.label}</h1>
        <p className="mb-4 rounded-md bg-amber-50 p-3 text-sm text-amber-900">
          Placeholder content. Nothing here reads a roster, a submission or a sign-in yet.
        </p>
        <section className="rounded-lg border border-gray-200 bg-white p-4 text-sm text-gray-700">
          This section is part of the training path and will fill in with the week's material.
        </section>
      </main>
    </div>
  );
}
