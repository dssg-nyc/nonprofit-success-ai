import { useState, type ReactNode } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, CheckSquare, Clipboard, Clock, Lightbulb, MessageCircle, PlayCircle, Wrench } from 'lucide-react';
import CoachPanel from './CoachPanel';
import { findLesson } from './content';
import { hasTranslation, LABELS, localize, readLang, writeLang } from './i18n/localize';
import type { Lang } from './i18n/types';
import { lessonKey } from './path';
import { useLearning } from './useLearning';
import { BookOfficeHoursButton } from './WorkshopsPanel';

function Section({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
      <h2 className="flex items-center gap-2 text-base font-bold text-dssg-blue">
        {icon}
        {title}
      </h2>
      {children}
    </section>
  );
}

/**
 * /learn/:trackId/:lessonId — one lesson in its six parts (#82). Keyed on the route so
 * Next/Prev start each lesson with fresh state (copy flag, minutes typed).
 */
export default function LessonPage({ userId }: { userId: string }) {
  const { trackId = '', lessonId = '' } = useParams();
  return <LessonView key={`${trackId}/${lessonId}`} userId={userId} trackId={trackId} lessonId={lessonId} />;
}

function LessonView({ userId, trackId, lessonId }: { userId: string; trackId: string; lessonId: string }) {
  const found = findLesson(trackId, lessonId);
  const [copied, setCopied] = useState(false);
  const learning = useLearning(userId);
  const [minutesInput, setMinutesInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [lang, setLang] = useState<Lang>(readLang);

  if (!found) return <Navigate to="/learn" replace />;
  const { index } = found;
  const canSpanish = hasTranslation(found.track.id, found.lesson.id, 'es');
  const shown: Lang = canSpanish ? lang : 'en';
  const { track, lesson, reviewed } = localize(found.track, found.lesson, shown);
  const L = LABELS[shown];
  const chooseLang = (next: Lang) => {
    setLang(next);
    writeLang(next);
  };
  const prev = track.lessons[index - 1];
  const next = track.lessons[index + 1];

  const done = learning.completed.has(lessonKey(track.id, lesson.id));

  const complete = async () => {
    setSaving(true);
    const n = minutesInput.trim() === '' ? null : Number(minutesInput);
    await learning.markComplete(track.id, lesson.id, n);
    setSaving(false);
  };

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(lesson.tryIt.prompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: the prompt stays selectable on the page.
    }
  };

  const list = (items: string[], ordered = false) => {
    const Tag = ordered ? 'ol' : 'ul';
    return (
      <Tag className={`space-y-2 text-sm text-slate-700 leading-relaxed pl-5 ${ordered ? 'list-decimal' : 'list-disc'}`}>
        {items.map((item) => <li key={item}>{item}</li>)}
      </Tag>
    );
  };

  return (
    <div className="bg-bg-base min-h-screen">
      <div lang={shown} className="max-w-3xl mx-auto px-4 py-8 space-y-5">
        <Link to="/learn" className="inline-flex items-center gap-1 py-2 text-sm font-bold text-slate-500 hover:text-dssg-blue">
          <ArrowLeft size={16} aria-hidden="true" /> Learning Hub
        </Link>

        {canSpanish && (
          <div role="group" aria-label="Language" className="flex gap-2">
            {(['en', 'es'] as const).map((l) => (
              <button
                key={l}
                type="button"
                lang={l}
                aria-pressed={shown === l}
                onClick={() => chooseLang(l)}
                className={`px-3 py-2 min-h-11 rounded-full border text-xs font-bold ${shown === l ? 'bg-dssg-blue text-white border-dssg-blue' : 'bg-white text-slate-600 border-slate-200'}`}
              >
                {l === 'en' ? 'English' : 'Español'}
              </button>
            ))}
          </div>
        )}
        {shown === 'es' && !reviewed && <p className="text-xs text-slate-500">{L.draft}</p>}

        <header>
          <p className="text-xs font-bold uppercase tracking-widest text-dssg-orange">
            {track.title} · Lesson {index + 1} of {track.lessons.length}
          </p>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-dssg-blue tracking-tight mt-1">{lesson.title}</h1>
          <p className="text-xs text-slate-500 mt-2 inline-flex items-center gap-1">
            <Clock size={14} aria-hidden="true" /> About {lesson.minutes} minutes
          </p>
        </header>

        <Section icon={<Lightbulb size={18} aria-hidden="true" />} title={L.why}>
          <p className="text-sm text-slate-700 leading-relaxed">{lesson.why}</p>
        </Section>

        <Section icon={<PlayCircle size={18} aria-hidden="true" />} title={L.watch}>
          {lesson.watch.videoUrl ? (
            <a href={lesson.watch.videoUrl} target="_blank" rel="noopener noreferrer" className="text-sm font-bold text-dssg-blue hover:underline">
              Watch the walkthrough video
            </a>
          ) : (
            <p className="text-xs text-slate-500">Video coming soon. The walkthrough:</p>
          )}
          {list(lesson.watch.steps)}
        </Section>

        <Section icon={<Clipboard size={18} aria-hidden="true" />} title={L.tryIt}>
          <p className="text-sm text-slate-600">Copy this prompt into your organization's AI tool. Replace the parts in [brackets].</p>
          <pre className="whitespace-pre-wrap break-words text-sm bg-slate-50 border border-slate-200 rounded-xl p-4 text-slate-800 font-mono">
            {lesson.tryIt.prompt}
          </pre>
          <button
            type="button"
            onClick={() => void copyPrompt()}
            className="inline-flex items-center gap-2 py-2.5 px-4 min-h-11 rounded-xl border-2 border-slate-200 text-sm font-bold text-slate-700 hover:border-slate-300"
          >
            {copied ? <Check size={16} aria-hidden="true" /> : <Clipboard size={16} aria-hidden="true" />}
            {copied ? 'Copied' : 'Copy prompt'}
          </button>
          <details className="text-sm">
            <summary className="cursor-pointer font-bold text-slate-700 py-2">What a good answer looks like</summary>
            <p className="whitespace-pre-wrap text-slate-600 leading-relaxed bg-slate-50 rounded-xl p-4 mt-1">{lesson.tryIt.exampleOutput}</p>
          </details>
        </Section>

        <Section icon={<Wrench size={18} aria-hidden="true" />} title={L.applyIt}>
          {list(lesson.applyIt, true)}
        </Section>

        <Section icon={<CheckSquare size={18} aria-hidden="true" />} title={L.checkIt}>
          {list(lesson.checkIt)}
          <CoachPanel lessonTitle={lesson.title} checklist={lesson.checkIt} />
        </Section>

        <Section icon={<MessageCircle size={18} aria-hidden="true" />} title={L.reflect}>
          <p className="text-sm text-slate-700 leading-relaxed">{lesson.reflect}</p>
          {done ? (
            <p role="status" className="inline-flex items-center gap-2 text-sm font-bold text-emerald-700">
              <Check size={16} aria-hidden="true" /> Lesson complete
            </p>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-end gap-3 pt-1">
              <label className="text-sm text-slate-600 flex flex-col gap-1">
                Minutes this saved you (optional)
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={6000}
                  value={minutesInput}
                  onChange={(e) => setMinutesInput(e.target.value)}
                  className="w-40 min-h-11 rounded-xl border-2 border-slate-200 px-3 text-sm"
                />
              </label>
              <button
                type="button"
                onClick={() => void complete()}
                disabled={saving || learning.loading}
                className="inline-flex items-center justify-center gap-2 py-2.5 px-4 min-h-11 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 disabled:opacity-60"
              >
                <Check size={16} aria-hidden="true" /> {saving ? 'Saving…' : 'Mark lesson complete'}
              </button>
            </div>
          )}
          {learning.error && <p role="alert" className="text-sm text-red-700">{learning.error}</p>}
        </Section>

        <nav aria-label="Lesson navigation" className="flex flex-col sm:flex-row gap-3 justify-between pt-2">
          {prev ? (
            <Link to={`/learn/${track.id}/${prev.id}`} className="inline-flex items-center gap-2 py-3 px-4 min-h-11 rounded-xl border-2 border-slate-200 text-sm font-bold text-slate-700 hover:border-slate-300">
              <ArrowLeft size={16} aria-hidden="true" /> {prev.title}
            </Link>
          ) : <span />}
          {next ? (
            <Link to={`/learn/${track.id}/${next.id}`} className="inline-flex items-center justify-end gap-2 py-3 px-4 min-h-11 rounded-xl bg-dssg-blue text-white text-sm font-bold hover:bg-dssg-blue-light">
              Next: {next.title} <ArrowRight size={16} aria-hidden="true" />
            </Link>
          ) : (
            <div className="flex flex-col sm:items-end gap-2">
              <p className="text-sm font-bold text-slate-700">You finished {track.title}.</p>
              <BookOfficeHoursButton />
              <Link to="/learn" className="text-sm font-bold text-dssg-blue hover:underline py-2">Back to all tracks</Link>
            </div>
          )}
        </nav>
      </div>
    </div>
  );
}
