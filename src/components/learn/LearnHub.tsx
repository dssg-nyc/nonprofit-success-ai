import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, BookOpen, Check, Clock, FileText, Lock, ShieldCheck } from 'lucide-react';
import MembershipButton from './membership/MembershipButton';
import { useMembership } from './membership/useMembership';
import NextLessonCard from './NextLessonCard';
import { earnedBadges, lessonKey, orderTracks, recommend, trackProgress } from './path';
import SkillsCheck from './SkillsCheck';
import { useLearning } from './useLearning';
import WorkshopsPanel from './WorkshopsPanel';

/**
 * /learn/lessons — the lessons (#82). Short lessons that apply AI to everyday nonprofit
 * work, starting with the required AI Foundations track, plus the workshop calendar and
 * office-hours booking. Lessons are available with membership; the prompt library at
 * /learn is free.
 */
export default function LearnHub({ userId, isStaff = false }: { userId: string; isStaff?: boolean }) {
  const learning = useLearning(userId);
  const membership = useMembership(userId, isStaff);
  const member = membership.active;
  const [editing, setEditing] = useState(false);
  const tracks = orderTracks(learning.profile);
  const badges = earnedBadges(learning.completed);
  const badgeIds = new Set(badges.map((b) => b.id));
  const showCheck = !learning.loading && (editing || !learning.profile);

  return (
    <div className="bg-bg-base min-h-screen">
      <div className="max-w-4xl mx-auto px-4 py-10 space-y-8">
        <header>
          <p className="text-xs font-bold uppercase tracking-widest text-dssg-orange">Learning Hub</p>
          <h1 className="text-3xl font-display font-bold text-dssg-blue tracking-tight mt-1">
            AI for the work you already do
          </h1>
          <p className="text-slate-600 mt-2 text-sm leading-relaxed">
            Short, practical lessons — 10 to 15 minutes each — on using AI safely for grants, data, donors,
            volunteers and operations. Every lesson ends with something you can use this week, and a checklist of
            what a person must check before anything goes out.
          </p>
        </header>

        <div className="flex gap-3 bg-white border border-slate-200 rounded-2xl p-4">
          <ShieldCheck className="text-emerald-600 shrink-0" size={20} aria-hidden="true" />
          <p className="text-sm text-slate-600 leading-relaxed">
            <strong className="text-slate-900">Protect the people you serve.</strong> Never paste names, contact
            details or records of clients, donors or volunteers into an AI tool. AI Foundations shows what is safe
            to use.
          </p>
        </div>

        {showCheck ? (
          <SkillsCheck
            initial={learning.profile}
            onSave={async (p) => {
              const ok = await learning.saveProfile(p);
              if (ok) setEditing(false);
              return ok;
            }}
            onCancel={learning.profile ? () => setEditing(false) : undefined}
          />
        ) : (
          !learning.loading && (
            <div className="space-y-2">
              <NextLessonCard
                next={recommend(learning.profile, learning.completed)}
                badges={badges}
                minutesSaved={learning.minutesSaved}
              />
              <button type="button" onClick={() => setEditing(true)} className="text-xs font-bold text-slate-500 hover:text-dssg-blue py-2">
                Change my answers
              </button>
            </div>
          )
        )}
        {learning.error && <p role="alert" className="text-sm text-red-700">{learning.error}</p>}

        {isStaff && (
          <Link to="/learn/impact" className="inline-flex items-center gap-2 text-sm font-bold text-dssg-blue hover:underline py-2">
            Staff: see Learning Hub impact
          </Link>
        )}

        <Link
          to="/learn"
          className="flex items-center gap-3 bg-white border border-slate-200 rounded-2xl p-4 hover:border-dssg-blue transition-colors"
        >
          <FileText className="text-dssg-orange shrink-0" size={20} aria-hidden="true" />
          <span className="text-sm text-slate-600">
            <strong className="block text-slate-900">Prompt Library (free)</strong>
            Ready-to-copy prompts by topic: fundraising, grants, volunteers, communications and more.
          </span>
        </Link>

        {!membership.loading && !member && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 bg-amber-50 border border-amber-200 rounded-2xl p-4">
            <Lock className="text-amber-700 shrink-0" size={20} aria-hidden="true" />
            <p className="text-sm text-slate-700 flex-1">
              <strong className="text-slate-900">Lessons are available with membership.</strong> Members get every
              lesson, badge and certificate.
            </p>
            <MembershipButton />
          </div>
        )}

        <section aria-labelledby="tracks-heading" className="space-y-4">
          <h2 id="tracks-heading" className="text-lg font-display font-bold text-dssg-blue">
            {learning.profile ? 'Your tracks, in the order we suggest' : 'Tracks'}
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            {tracks.map((track) => {
              const minutes = track.lessons.reduce((sum, l) => sum + l.minutes, 0);
              const done = trackProgress(track, learning.completed);
              return (
                <article key={track.id} className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col gap-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-bold text-slate-900">{track.title}</h3>
                    {badgeIds.has(track.id) && (
                      <Link to={`/learn/certificate/${track.id}`} className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                        <Award size={12} aria-hidden="true" /> Badge earned · certificate
                      </Link>
                    )}
                    {track.required && (
                      <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-dssg-blue text-white">
                        Start here
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">{track.summary}</p>
                  <p className="text-xs text-slate-500 flex items-center gap-3">
                    <span className="inline-flex items-center gap-1"><BookOpen size={14} aria-hidden="true" /> {track.lessons.length} lessons</span>
                    <span className="inline-flex items-center gap-1"><Clock size={14} aria-hidden="true" /> about {minutes} min</span>
                    {done > 0 && <span className="font-bold text-emerald-700">{done} of {track.lessons.length} done</span>}
                  </p>
                  <ol className="space-y-1">
                    {track.lessons.map((lesson, i) => (
                      <li key={lesson.id}>
                        {!member ? (
                          <span className="flex gap-2 py-2 text-sm text-slate-500">
                            <Lock size={14} className="w-4 shrink-0 mt-0.5" aria-label="Members only" />
                            <span>{lesson.title}</span>
                          </span>
                        ) : (
                        <Link
                          to={`/learn/${track.id}/${lesson.id}`}
                          className="flex gap-2 py-2 text-sm text-dssg-blue hover:underline"
                        >
                          {learning.completed.has(lessonKey(track.id, lesson.id)) ? (
                            <Check size={16} className="text-emerald-600 w-4 shrink-0" aria-label="Done" />
                          ) : (
                            <span className="text-slate-400 w-4 shrink-0">{i + 1}.</span>
                          )}
                          <span>{lesson.title}</span>
                        </Link>
                        )}
                      </li>
                    ))}
                  </ol>
                  {member ? (
                    <Link
                      to={`/learn/${track.id}/${track.lessons[0].id}`}
                      className="mt-auto inline-flex items-center justify-center py-3 px-4 min-h-11 bg-dssg-blue text-white rounded-xl text-sm font-bold hover:bg-dssg-blue-light transition-colors"
                    >
                      Start the track
                    </Link>
                  ) : (
                    <MembershipButton className="mt-auto" />
                  )}
                </article>
              );
            })}
          </div>
        </section>

        <WorkshopsPanel />

      </div>
    </div>
  );
}
