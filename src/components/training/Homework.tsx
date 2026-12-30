import { useState } from 'react';
import { BookOpen, ExternalLink, Play, PlayCircle } from 'lucide-react';
import { EXTRA_COURSE_URL, EXTRA_LECTURES, HOMEWORK, handbookLink, manualLink, type Homework as Assignment } from '../../lib/trainingHomework';
import type { TrainingRole } from '../../lib/trainingGate';
import { WORKSHOPS } from '../../lib/trainingWorkshops';
import { PageHead, Panel, PRIMARY } from './ui';

const LINK = 'inline-flex items-center gap-2 min-h-11 text-sm font-bold underline';

/** One player a workshop. Nothing loads from YouTube until someone presses play. */
function Lectures({ videos, playing, onPlay }: { videos: Assignment['videos']; playing: boolean; onPlay: () => void }) {
  const [at, setAt] = useState(0);
  const video = videos[at];
  return (
    <div className="space-y-3">
      <div className="aspect-video rounded-xl overflow-hidden border-2 border-slate-200 bg-black">
        {playing ? (
          <iframe
            key={video.id}
            className="w-full h-full border-0"
            src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0`}
            title={video.title}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        ) : (
          <button type="button" onClick={onPlay} className="relative w-full h-full" aria-label={`Play ${video.title}`}>
            <img src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`} alt="" loading="lazy" className="w-full h-full object-cover" />
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="w-16 h-16 rounded-full bg-dssg-orange text-white flex items-center justify-center shadow-[0_0_24px_rgba(244,126,45,0.7)]"><Play size={28} aria-hidden="true" /></span>
            </span>
          </button>
        )}
      </div>
      <p className="m-0 text-sm text-slate-700"><strong className="text-slate-900">{video.label}:</strong> {video.title}. <a href={`https://youtu.be/${video.id}`} target="_blank" rel="noreferrer" className="underline">Open on YouTube</a></p>
      <ul className="flex flex-wrap gap-2 m-0 p-0 list-none" aria-label="Lectures">
        {videos.map((v, i) => (
          <li key={v.id}>
            <button
              type="button"
              aria-pressed={i === at}
              title={v.title}
              onClick={() => { setAt(i); onPlay(); }}
              className={`px-3 py-2 min-h-11 min-w-11 rounded-full border text-xs font-bold ${i === at ? 'bg-dssg-blue text-white border-dssg-blue' : 'bg-white text-slate-600 border-slate-200'}`}
            >
              {v.label.replace('Lecture ', '')}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Homework({ role }: { role: TrainingRole }) {
  const fellow = role === 'fellow';
  // One player at a time: starting one puts the other back to its picture.
  const [active, setActive] = useState<number | null>(null);
  return (
    <>
      <PageHead label="Training" title="Homework">{fellow ? 'Three Sunday classes. Read and watch before each one.' : 'Three squad meetings. Read and watch before each one.'}</PageHead>
      <p className="m-0"><a href={handbookLink()} target="_blank" rel="noreferrer" className={LINK}><BookOpen size={16} aria-hidden="true" /> Data Diplomats Fellowship Handbook <ExternalLink size={14} aria-hidden="true" /></a></p>
      {HOMEWORK.map((h) => (
        <Panel key={h.workshop} icon={<BookOpen size={18} aria-hidden="true" />} title={`Workshop ${h.workshop} · ${fellow ? WORKSHOPS[h.workshop - 1].sunday : `squad meeting ${WORKSHOPS[h.workshop - 1].squadWeek}`}`}>
          <div className="rounded-xl border border-slate-200 p-4 space-y-3">
            <p className="m-0 text-[10px] uppercase tracking-widest font-bold text-dssg-orange">Read</p>
            <p className="m-0 text-sm text-slate-700 leading-relaxed">
              Leadership manual "Organizing: People, Power, Change", <strong className="text-slate-900">pages {h.pages.from} to {h.pages.to}</strong>. {h.pages.note}.
            </p>
            <a href={manualLink(h.pages.from)} target="_blank" rel="noreferrer" className={`${PRIMARY} inline-flex items-center gap-2 text-sm no-underline`}>
              Open the manual at page {h.pages.from} <ExternalLink size={14} aria-hidden="true" />
            </a>
            <p className="m-0 text-xs text-slate-500">In the Fellowship Handbook:</p>
            <ul className="flex flex-wrap gap-x-5 m-0 p-0 list-none">
              {h.handbook.map((s) => (
                <li key={s.heading}><a href={handbookLink(s.heading)} target="_blank" rel="noreferrer" className={LINK}>{s.title} <ExternalLink size={13} aria-hidden="true" /></a></li>
              ))}
            </ul>
          </div>
          {h.watch && (
            <div className="rounded-xl border border-slate-200 p-4 space-y-3">
              <p className="m-0 flex items-center gap-2 text-[10px] uppercase tracking-widest font-bold text-dssg-orange"><PlayCircle size={14} aria-hidden="true" /> Watch: {h.watch}</p>
              <Lectures videos={h.videos} playing={active === h.workshop} onPlay={() => setActive(h.workshop)} />
            </div>
          )}
        </Panel>
      ))}
      <Panel icon={<PlayCircle size={18} aria-hidden="true" />} title="Extra resources · optional">
        <p className="m-0 text-sm text-slate-700 leading-relaxed">Want more? Dr. Ganz's full Harvard course, "Organizing: People, Power, Change" (2014), {EXTRA_LECTURES.length} long lectures. You do not need these for any workshop.</p>
        <p className="m-0"><a href={EXTRA_COURSE_URL} target="_blank" rel="noreferrer" className={LINK}>Open the full playlist <ExternalLink size={14} aria-hidden="true" /></a></p>
        <ul className="grid sm:grid-cols-2 gap-x-5 m-0 p-0 list-none">
          {EXTRA_LECTURES.map((v) => (
            <li key={v.id}><a href={`https://youtu.be/${v.id}`} target="_blank" rel="noreferrer" className={LINK}>{v.title} <ExternalLink size={13} aria-hidden="true" /></a></li>
          ))}
        </ul>
      </Panel>
    </>
  );
}
