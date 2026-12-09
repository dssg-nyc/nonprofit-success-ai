import { Link } from 'react-router-dom';
import { ArrowRight, Award, Clock } from 'lucide-react';
import type { NextLesson } from './path';
import type { Track } from './types';

/** "Your next lesson" plus earned badges, shared by /learn and /journey (#82, phase 2). */
export default function NextLessonCard({
  next,
  badges,
  minutesSaved,
}: {
  next: NextLesson | null;
  badges: Track[];
  minutesSaved: number;
}) {
  return (
    <section aria-label="Your learning progress" className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
      {next ? (
        <Link to={`/learn/${next.trackId}/${next.lessonId}`} className="flex items-center gap-4 group">
          <div className="flex-1">
            <p className="text-xs font-bold uppercase tracking-widest text-dssg-orange">Your next lesson · {next.trackTitle}</p>
            <p className="text-base font-bold text-slate-900 group-hover:text-dssg-blue mt-1">{next.lessonTitle}</p>
            <p className="text-xs text-slate-500 mt-1 inline-flex items-center gap-1">
              <Clock size={14} aria-hidden="true" /> About {next.minutes} minutes
            </p>
          </div>
          <ArrowRight className="text-dssg-blue shrink-0" size={20} aria-hidden="true" />
        </Link>
      ) : (
        <p className="text-sm font-bold text-emerald-700">You have finished every lesson. New tracks are on the way.</p>
      )}
      {(badges.length > 0 || minutesSaved > 0) && (
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          {badges.map((b) => (
            <Link
              key={b.id}
              to={`/learn/certificate/${b.id}`}
              title={`Certificate for ${b.title}`}
              className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-2 rounded-full bg-amber-50 text-amber-800 border border-amber-200 hover:border-amber-400"
            >
              <Award size={14} aria-hidden="true" /> {b.title}
            </Link>
          ))}
          {minutesSaved > 0 && (
            <span className="text-xs text-slate-500">
              You’ve reported saving about {minutesSaved >= 120 ? `${Math.round(minutesSaved / 6) / 10} hours` : `${minutesSaved} minutes`}.
            </span>
          )}
        </div>
      )}
    </section>
  );
}
