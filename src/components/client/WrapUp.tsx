import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { BookOpen, FileText, Trophy, Wrench } from 'lucide-react';
import type { Engagement } from '../../types';

/**
 * The post-hackathon wrap-up (#90): what was built and how to keep it running. A thank-you,
 * not a sales step. Shown when the journey is complete.
 */
export default function WrapUp({ engagements }: { engagements: readonly Engagement[] }) {
  const reduce = useReducedMotion();
  const project = engagements.find((e) => e.stage === 'hackathon_ready')?.hackathon_project;
  const keepRunning = [
    'Name one person who owns the tool day to day.',
    'Write down where the data comes from and how often it updates.',
    'Put a 15-minute check-in on the calendar for 30 days after the build.',
    'Tell your board and funders what changed — the brief below helps.',
  ];
  return (
    <motion.section
      initial={reduce ? false : { opacity: 0, scale: 0.95 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true }}
      transition={{ type: 'spring', stiffness: 120, damping: 16 }}
      className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-dssg-blue to-sky-700 text-white p-6 sm:p-8 space-y-5"
      aria-label="Your project wrap-up"
    >
      <motion.div
        className="absolute -right-6 -top-6 text-amber-300/30"
        animate={reduce ? undefined : { rotate: [0, 8, -8, 0] }}
        transition={{ duration: 6, repeat: Infinity }}
        aria-hidden="true"
      >
        <Trophy size={140} />
      </motion.div>
      <div className="relative">
        <p className="text-xs font-bold uppercase tracking-[0.25em] text-amber-200">Quest complete</p>
        <h2 className="text-2xl sm:text-3xl font-display font-bold mt-1">Thank you for building with DSSG NYC</h2>
        <p className="text-blue-50 text-sm mt-2 max-w-xl">
          {project ? `Your project, “${project}”, is ready for its volunteer team.` : 'Your project is ready for its volunteer team.'} Here is how to
          make what gets built last.
        </p>
      </div>
      <div className="relative bg-white/10 rounded-2xl p-4">
        <h3 className="flex items-center gap-2 font-bold text-sm">
          <Wrench size={16} aria-hidden="true" /> Keep it running
        </h3>
        <ul className="mt-2 space-y-1.5 text-sm text-blue-50 list-disc pl-5">
          {keepRunning.map((k) => (
            <li key={k}>{k}</li>
          ))}
        </ul>
      </div>
      <div className="relative flex flex-wrap gap-3">
        <Link to="/journey/brief" className="inline-flex items-center gap-2 min-h-11 px-4 rounded-xl bg-white text-dssg-blue text-sm font-bold">
          <FileText size={16} aria-hidden="true" /> Your project brief
        </Link>
        <Link to="/learn" className="inline-flex items-center gap-2 min-h-11 px-4 rounded-xl bg-white/15 text-white text-sm font-bold">
          <BookOpen size={16} aria-hidden="true" /> Prompt Library
        </Link>
      </div>
    </motion.section>
  );
}
