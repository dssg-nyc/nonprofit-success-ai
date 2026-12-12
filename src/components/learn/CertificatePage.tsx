import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, Award, Printer } from 'lucide-react';
import { TRACKS } from './content';
import { earnedBadges } from './path';
import { useLearning } from './useLearning';

/**
 * /learn/certificate/:trackId — a printable certificate for a finished track (#82, phase 4).
 * The name is typed here and never saved (no PII in the app schema, #28); the date is the
 * day it is printed.
 */
export default function CertificatePage({ userId, defaultName }: { userId: string; defaultName: string | null }) {
  const { trackId = '' } = useParams();
  const track = TRACKS.find((t) => t.id === trackId);
  const learning = useLearning(userId);
  const [name, setName] = useState(defaultName ?? '');

  if (!track) return <Navigate to="/learn/lessons" replace />;
  if (learning.loading) return <p className="p-8 text-sm text-slate-500">Loading…</p>;
  const earned = earnedBadges(learning.completed).some((b) => b.id === track.id);
  const minutes = track.lessons.reduce((sum, l) => sum + l.minutes, 0);
  const today = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  return (
    <div className="bg-bg-base min-h-screen print:bg-white">
      <div className="max-w-3xl mx-auto px-4 py-8 space-y-5">
        <div className="print:hidden space-y-4">
          <Link to="/learn/lessons" className="inline-flex items-center gap-1 py-2 text-sm font-bold text-slate-500 hover:text-dssg-blue">
            <ArrowLeft size={16} aria-hidden="true" /> Learning Hub
          </Link>
          {earned ? (
            <div className="flex flex-col sm:flex-row sm:items-end gap-3">
              <label className="text-sm text-slate-600 flex flex-col gap-1 flex-1">
                Name on the certificate (not saved)
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={80}
                  className="min-h-11 rounded-xl border-2 border-slate-200 px-3 text-sm"
                />
              </label>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-2 py-2.5 px-4 min-h-11 rounded-xl bg-dssg-blue text-white text-sm font-bold hover:bg-dssg-blue-light"
              >
                <Printer size={16} aria-hidden="true" /> Print or save as PDF
              </button>
            </div>
          ) : (
            <p role="status" className="text-sm text-slate-700 bg-white border border-slate-200 rounded-2xl p-4">
              Finish every lesson in {track.title} to get its certificate.{' '}
              <Link to={`/learn/${track.id}/${track.lessons[0].id}`} className="font-bold text-dssg-blue hover:underline">
                Go to the track
              </Link>
            </p>
          )}
        </div>

        {earned && (
          <article
            aria-label="Certificate"
            className="bg-white border-4 border-double border-dssg-blue rounded-2xl p-8 sm:p-12 text-center space-y-4 print:border-8 print:rounded-none"
          >
            <Award className="mx-auto text-dssg-orange" size={48} aria-hidden="true" />
            <p className="text-xs font-bold uppercase tracking-[0.3em] text-slate-500">Certificate of completion</p>
            <p className="text-3xl sm:text-4xl font-display font-bold text-slate-900 break-words min-h-10">{name.trim() || ' '}</p>
            <p className="text-sm text-slate-600">has completed the Learning Hub track</p>
            <p className="text-2xl font-display font-bold text-dssg-blue">{track.title}</p>
            <p className="text-sm text-slate-600">
              {track.lessons.length} lessons · about {minutes} minutes of practice
            </p>
            <p className="text-sm text-slate-500 pt-4">NYC Data Science for Social Good · {today}</p>
          </article>
        )}
      </div>
    </div>
  );
}
