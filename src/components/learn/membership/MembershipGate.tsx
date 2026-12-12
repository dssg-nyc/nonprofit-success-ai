import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import MembershipButton from './MembershipButton';
import { useMembership } from './useMembership';

/** Wraps a lesson or certificate page: members and staff see it, everyone else the offer (#82). */
export default function MembershipGate({ userId, isStaff = false, children }: { userId: string; isStaff?: boolean; children: ReactNode }) {
  const { loading, active } = useMembership(userId, isStaff);
  if (loading) return <p className="p-8 text-sm text-slate-500">Loading…</p>;
  if (active) return <>{children}</>;
  return (
    <div className="bg-bg-base min-h-screen">
      <div className="max-w-xl mx-auto px-4 py-12 space-y-5">
        <Link to="/learn/lessons" className="inline-flex items-center gap-1 py-2 text-sm font-bold text-slate-500 hover:text-dssg-blue">
          <ArrowLeft size={16} aria-hidden="true" /> All lessons
        </Link>
        <h1 className="text-2xl font-display font-bold text-dssg-blue">This lesson is for members</h1>
        <p className="text-sm text-slate-600">
          Lessons, badges and certificates are available with membership. The prompt library stays free.
        </p>
        <div className="flex flex-wrap gap-3">
          <MembershipButton />
          <Link to="/learn" className="inline-flex items-center py-3 px-4 min-h-11 rounded-xl border-2 border-slate-200 text-sm font-bold text-slate-700">
            Browse free prompts
          </Link>
        </div>
      </div>
    </div>
  );
}
