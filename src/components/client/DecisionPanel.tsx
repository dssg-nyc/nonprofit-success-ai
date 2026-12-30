import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { BookOpen, Compass, Heart } from 'lucide-react';
import type { JourneyStatusView } from '../../lib/journeyProgress';

const WEBSITE = 'https://www.nyc-dssg.org';

/**
 * A kind "not right now" (#90). Shown instead of the trail when DSSG redirected or
 * declined the application: the reason in DSSG's words, what is still free, and how to
 * come back.
 */
export default function DecisionPanel({ status }: { status: JourneyStatusView }) {
  const reduce = useReducedMotion();
  const redirected = status.decision === 'redirected';
  return (
    <motion.section
      initial={reduce ? false : { opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      className="t-card bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-5"
      aria-label="Your application decision"
    >
      <div className="flex items-center gap-3">
        <span className="w-12 h-12 rounded-2xl bg-orange-50 text-dssg-orange flex items-center justify-center">
          {redirected ? <Compass size={24} aria-hidden="true" /> : <Heart size={24} aria-hidden="true" />}
        </span>
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {redirected ? 'A different path is a better fit' : 'Not right now — and thank you'}
          </h2>
          <p className="text-sm text-slate-500">
            {redirected
              ? 'DSSG reviewed your application and thinks another route will serve you better.'
              : 'DSSG can’t take on this project at the moment. That isn’t a judgment of your work.'}
          </p>
        </div>
      </div>

      {status.reason && (
        <blockquote className="border-l-4 border-dssg-orange bg-orange-50/50 rounded-r-xl p-4 text-sm text-slate-700">
          {status.reason}
          {status.contactName && (
            <footer className="mt-2 text-xs text-slate-500">
              — {status.contactName}
              {status.contactRole ? `, ${status.contactRole}` : ''}
            </footer>
          )}
        </blockquote>
      )}

      <div className="grid sm:grid-cols-2 gap-3">
        <Link to="/learn" className="flex items-start gap-3 rounded-2xl border border-slate-200 p-4 hover:border-dssg-blue">
          <BookOpen className="text-dssg-orange shrink-0" size={20} aria-hidden="true" />
          <span className="text-sm text-slate-600">
            <strong className="block text-slate-900">Keep the free Prompt Library</strong>
            50 ready-to-copy prompts for grants, fundraising, volunteers and more.
          </span>
        </Link>
        <a href={`${WEBSITE}/#projects`} className="flex items-start gap-3 rounded-2xl border border-slate-200 p-4 hover:border-dssg-blue">
          <Compass className="text-dssg-blue shrink-0" size={20} aria-hidden="true" />
          <span className="text-sm text-slate-600">
            <strong className="block text-slate-900">Apply again later</strong>
            Needs change. When you have a new project, apply on the DSSG website.
          </span>
        </a>
      </div>
    </motion.section>
  );
}
