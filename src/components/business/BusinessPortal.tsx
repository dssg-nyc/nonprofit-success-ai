import { useState, useEffect } from 'react';
import { ErrorBanner } from '../ErrorBanner';
import { reportSupabaseError } from '../supabaseErrors';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  supabase, liveQuery, toColumns, handleSupabaseError, OperationType,
} from '../../lib/supabase';
import type { TablesInsert } from '../../lib/database.types';
import { businessFromRow, engagementFromRow } from '../../lib/domainRows';
import { deriveCurrentStage } from '../../lib/lifecycle';
import { Business, Engagement, EngagementStage, EngagementStatus } from '../../types';
import { ChroniclePanel } from '../chronicle/ChroniclePanel';
import { EnvoyPanel } from '../envoy/EnvoyPanel';
import { HealthCard } from '../pulse/HealthCard';
import { StageTransition } from '../pulse/StageTransition';
import { LOG_KIND_LABEL, foldStageLogs, formatLogTime } from './stageLog';
import type { LogKind, StageLogEntry } from './stageLog';
import { motion, AnimatePresence } from 'motion/react';
import type { LucideIcon } from 'lucide-react';
import {
  History,
  DollarSign,
  ShieldCheck,
  Target,
  Code2,
  CheckCircle,
  ChevronLeft,
  Building2
} from 'lucide-react';

interface FeedItem {
  id: string;
  type: 'status' | 'log';
  stage: EngagementStage;
  stageName: string;
  status?: EngagementStatus;
  text?: string;
  logKind?: LogKind;
  /** Milliseconds since the epoch; 0 when the row carries no readable time. */
  timestamp: number;
  engagement: Engagement;
}

type StageLogs = Map<string, StageLogEntry[]>;

/** The note and session rows of `engagement_events` for these stage rows, grouped by row. */
async function loadStageLogs(engagements: Engagement[]): Promise<StageLogs> {
  const ids = engagements.map(e => e.id).filter(Boolean);
  if (ids.length === 0) return new Map();

  const { data, error } = await supabase
    .from('engagement_events')
    .select('engagement_id, detail, created_at, kind')
    .in('engagement_id', ids)
    .in('kind', ['note_added', 'session_held']);

  if (error) throw error;
  return foldStageLogs(data ?? []);
}

const STAGES: { id: EngagementStage; label: string; short: string; icon: LucideIcon; color: string }[] = [
  { id: 'initial_meeting', label: 'Initial Meeting', short: 'Meeting', icon: History, color: 'text-blue-600 bg-blue-100' },
  { id: 'budget_check', label: 'Budget Check', short: 'Budget', icon: DollarSign, color: 'text-emerald-600 bg-emerald-100' },
  { id: 'data_ethics_committee', label: 'Data Ethics Committee', short: 'Ethics', icon: ShieldCheck, color: 'text-amber-600 bg-amber-100' },
  { id: 'scoping', label: 'Scoping', short: 'Scoping', icon: Target, color: 'text-indigo-600 bg-indigo-100' },
  { id: 'hackathon_ready', label: 'Hackathon Ready', short: 'Hackathon', icon: Code2, color: 'text-rose-600 bg-rose-100' },
  { id: 'membership', label: 'Membership', short: 'Membership', icon: CheckCircle, color: 'text-purple-600 bg-purple-100' },
];

export default function BusinessPortal({ isAdmin = false }: { isAdmin?: boolean }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [business, setBusiness] = useState<Business | null>(null);
  const [engagements, setEngagements] = useState<Engagement[]>([]);
  const [activeStage, setActiveStage] = useState<EngagementStage>('initial_meeting');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stageLogTab, setStageLogTab] = useState<'current' | 'history'>('current');
  const [newLogEntry, setNewLogEntry] = useState('');
  const [logKind, setLogKind] = useState<LogKind>('note_added');
  const [logs, setLogs] = useState<StageLogs>(new Map());
  // Bumped after a stage change so the stage rows and the health signal are read again
  // without waiting for the realtime channel.
  const [refreshKey, setRefreshKey] = useState(0);
  const [feedDetail, setFeedDetail] = useState<FeedItem | null>(null);

  useEffect(() => {

    if (!id) return;

    // Fetch Business. RLS restricts this to rows the caller owns, so a business belonging
    // to someone else comes back empty and redirects — the same outcome as "not found",
    // which is deliberate: it does not disclose that the row exists.
    const fetchBusiness = async () => {
      const { data, error } = await supabase
        .from('businesses')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (error) {
        setError(
          reportSupabaseError(error, OperationType.GET, `businesses/${id}`, 'Could not load this business. Reload to try again.'),
        );
        setLoading(false);
        return;
      }

      if (data) setBusiness(businessFromRow(data));
      else navigate('/dashboard');
    };

    void fetchBusiness();

    const unsubscribe = liveQuery(
      'engagements',
      () => supabase.from('engagements').select('*').eq('business_id', id),
      engagementFromRow,
      (data) => {
        setEngagements(data);
        // Open on the stage the business is at.
        const current = deriveCurrentStage(data);
        if (current) setActiveStage(current.stage);
        setLoading(false);

        loadStageLogs(data).then(setLogs).catch((err) => {
          setError(
            reportSupabaseError(err, OperationType.LIST, 'engagement_events', 'Could not load the stage logs. Notes and sessions may be missing below.'),
          );
        });
      },
      (err) => {
        setLoading(false);
        setError(
          reportSupabaseError(err, OperationType.LIST, 'engagements', 'Could not load engagements. The stages shown may be incomplete.'),
        );
      },
    );

    return unsubscribe;
  }, [id, navigate, refreshKey]);

  const getCurrentEngagement = () => engagements.find(e => e.stage === activeStage);

  const generateFeedItems = () => {
    const items: FeedItem[] = [];
    engagements.forEach(engagement => {
      items.push({
        id: `${engagement.id}-status`,
        type: 'status',
        stage: engagement.stage,
        stageName: STAGES.find(s => s.id === engagement.stage)?.label || engagement.stage,
        status: engagement.status,
        timestamp: (engagement.updatedAt?.seconds ?? 0) * 1000,
        engagement
      });
      (logs.get(engagement.id) ?? []).forEach((log, idx) => {
        items.push({
          id: `${engagement.id}-log-${idx}`,
          type: 'log',
          stage: engagement.stage,
          stageName: STAGES.find(s => s.id === engagement.stage)?.label || engagement.stage,
          text: log.text,
          logKind: log.kind,
          timestamp: Date.parse(log.at) || 0,
          engagement
        });
      });
    });
    return items.sort((a, b) => b.timestamp - a.timestamp);
  };

  // Stage changes are not written from the browser: engagements is read-only to partners
  // (0001_core) and stages move only through transition_engagement() (/api/engagement-
  // transition). A log entry is an append-only event on the stage's row: `note_added`, or
  // for staff `session_held` (a session may be logged with no description).
  const addStageLog = async (logText: string, kind: LogKind) => {
    const text = logText.trim();
    if (!text && kind === 'note_added') return;


    const existing = getCurrentEngagement();
    if (!id || !existing) {
      setError('Notes attach to a started stage. This stage has not started yet.');
      return;
    }

    if (!existing.organizationId) {
      setError('This stage is not linked to an organization yet; ask DSSG staff.');
      return;
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    setSaving(true);
    try {
      const { error } = await supabase.from('engagement_events').insert(
        toColumns<TablesInsert<'engagement_events'>>({
          engagementId: existing.id,
          organizationId: existing.organizationId,
          createdBy: user.id,
          kind,
          detail: text ? { text } : {},
        }),
      );

      if (error) handleSupabaseError(error, OperationType.CREATE, 'engagement_events');
      // The engagements subscription does not fire on an event insert, so append locally.
      const entry: StageLogEntry = { kind, text, at: new Date().toISOString() };
      setLogs(prev => new Map(prev).set(existing.id, [...(prev.get(existing.id) ?? []), entry]));
      setNewLogEntry('');
    } catch {
      // handleSupabaseError has already logged the code; the row itself is not logged.
      setError('Could not save this entry. It was not recorded.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="h-screen flex items-center justify-center">Loading portal...</div>;
  if (!business) {
    // A failed load used to render nothing at all; show why.
    return error ? (
      <div className="max-w-2xl mx-auto px-4 py-24">
        <ErrorBanner message={error} onDismiss={() => navigate('/dashboard')} />
      </div>
    ) : null;
  }

  const currentEngagement = getCurrentEngagement();
  const currentLogs = currentEngagement ? logs.get(currentEngagement.id) ?? [] : [];
  // Where the business is, as opposed to the stage being viewed (`activeStage`).
  const live = deriveCurrentStage(engagements);
  const engagementIds = engagements.map(e => e.id);
  const membershipRow = engagements.find(e => e.stage === 'membership');

  return (
    <div className="bg-bg-base min-h-screen">
      <ErrorBanner message={error} onDismiss={() => setError(null)} />
      {/* Header Strategy */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 py-6 flex items-center justify-between">
          <button
            onClick={() => navigate('/dashboard')}
            className="flex items-center gap-2 text-slate-400 hover:text-dssg-blue transition-all font-bold text-[10px] uppercase tracking-[0.2em]"
          >
            <ChevronLeft size={14} />
            Portfolio Index
          </button>
          {isAdmin && (
            <div className="flex items-center gap-6">
              <Link
                to="/projects"
                className="text-slate-400 hover:text-dssg-blue transition-all font-bold text-[10px] uppercase tracking-[0.2em]"
              >
                Projects
              </Link>
              <Link
                to={`/architect/plan/${business.id}`}
                className="text-slate-400 hover:text-dssg-blue transition-all font-bold text-[10px] uppercase tracking-[0.2em]"
              >
                Architect plan
              </Link>
            </div>
          )}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-12 animate-fade-in-up">
        {/* Bento Grid Strategy */}
        <div className="grid grid-cols-12 grid-rows-6 gap-8 h-auto lg:min-h-[900px]">
          {/* Profile Card — Brand Authority Variant */}
          <div className="col-span-12 lg:col-span-4 row-span-2 bento-card bg-dssg-blue text-white p-10 relative overflow-hidden flex flex-col justify-between">
            <div className="relative z-10 min-w-0">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-white/10 rounded-lg text-[10px] font-bold uppercase tracking-widest text-blue-100 mb-8">
                <Building2 size={12} />
                Client Profile
              </div>
              <h1 className="text-3xl sm:text-4xl font-display font-bold text-white leading-tight mb-2 italic break-words">
                {business.name}
              </h1>
              <p className="text-sm font-medium text-blue-200 opacity-80 uppercase tracking-widest">
                {business.type.replace('_', ' ')} Partner
              </p>
            </div>

            <div className="relative z-10 grid grid-cols-2 gap-6 pt-8 border-t border-white/10">
              <div>
                <p className="text-[9px] font-bold text-blue-300 uppercase tracking-widest mb-1">Industry focus</p>
                <p className="text-sm font-bold">{business.industry || 'General'}</p>
              </div>
              <div>
                <p className="text-[9px] font-bold text-blue-300 uppercase tracking-widest mb-1">NYC Partnership</p>
                <p className="text-sm font-bold">Est. {new Date((business.createdAt?.seconds ?? NaN) * 1000).getFullYear()}</p>
              </div>
            </div>

            <div className="absolute -right-12 -bottom-12 opacity-10 rotate-12 scale-110">
              <Building2 size={240} />
            </div>
          </div>

          {/* Workflow Status — Roadmap Strategy */}
          <div className="col-span-12 lg:col-span-8 row-span-2 bento-card p-10 flex flex-col justify-between accent-stripe-blue">
            <div className="flex justify-between items-start mb-8">
              <div>
                <h2 className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 mb-1">Onboarding Roadmap</h2>
                <p className="text-xl font-display font-medium text-slate-800">Engagement Lifecycle Progress</p>
              </div>
              <span className={`px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest shadow-sm ${
                currentEngagement?.status === 'completed' ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' :
                currentEngagement?.status === 'in_progress' ? 'bg-dssg-orange-light/10 text-dssg-orange border border-dssg-orange/20' :
                'bg-slate-50 text-slate-400 border border-slate-100'
              }`}>
                Current Stage: {STAGES.find(s => s.id === activeStage)?.label}
              </span>
            </div>

            <div className="overflow-x-auto pb-2">
              <div className="flex items-center justify-between gap-3 min-w-[34rem] px-6 relative">
                {STAGES.map((s, idx) => {
                  const stageData = engagements.find(e => e.stage === s.id);
                  const isCompleted = stageData?.status === 'completed';
                  const isActive = activeStage === s.id;

                  return (
                    <div key={s.id} className="flex flex-col items-center gap-4 relative z-10 group cursor-pointer" onClick={() => setActiveStage(s.id)}>
                      <div className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-all duration-500 border ${
                        isCompleted ? 'bg-dssg-blue text-white shadow-xl shadow-blue-900/20 border-dssg-blue' :
                        isActive ? 'bg-white border-2 border-dssg-blue ring-4 ring-blue-50 text-dssg-blue' :
                        'bg-slate-50 text-slate-300 border-slate-100'
                      }`}>
                        {isCompleted ? <CheckCircle size={28} /> : <span className="font-display font-bold text-lg leading-none">0{idx + 1}</span>}
                      </div>
                      <span className={`text-[9px] font-bold uppercase tracking-[0.3em] ${isActive ? 'text-dssg-blue' : 'text-slate-400 opacity-60'}`}>
                        {s.short}
                      </span>
                    </div>
                  );
                })}
                {/* Connector Line Base Pattern */}
                <div className="absolute left-[8%] right-[8%] top-[35%] h-[2px] bg-slate-100 -z-0 hidden lg:block" />
              </div>
            </div>
          </div>

          {/* Action Log (Bento: Tall) */}
          <div className="col-span-12 lg:col-span-3 row-span-4 bento-card p-6 flex flex-col">
            <h2 className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 mb-6">Engagement Feed</h2>
            <div className="space-y-3 flex-grow overflow-y-auto">
              {generateFeedItems().map(item => (
                <motion.button
                  key={item.id}
                  onClick={() => setFeedDetail(item)}
                  className="w-full text-left p-3 bg-slate-50 hover:bg-blue-50 border border-slate-100 hover:border-dssg-blue rounded-lg transition-all group"
                >
                  <div className="flex gap-3 items-start">
                    <div className={`w-1 h-8 rounded-full shrink-0 ${
                      item.type === 'status' ? (item.status === 'completed' ? 'bg-emerald-500' : 'bg-amber-400') : 'bg-blue-500'
                    }`} />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-800 uppercase tracking-tight truncate">{item.stageName}</p>
                      <p className="text-[10px] text-slate-500 font-medium">
                        {item.type === 'status' ? `Status: ${item.status}` : LOG_KIND_LABEL[item.logKind ?? 'note_added']}
                      </p>
                      <p className="text-[9px] text-slate-400 mt-1">
                        {item.timestamp ? new Date(item.timestamp).toLocaleDateString() : 'Date unknown'}
                      </p>
                    </div>
                  </div>
                </motion.button>
              ))}
            </div>
          </div>

          {/* Budget/Project Detail — Stat Block Pattern */}
          <div className={`col-span-12 lg:col-span-5 ${isAdmin && live ? 'row-span-2' : 'row-span-4'} bento-card p-10 flex flex-col justify-between ${
            activeStage === 'hackathon_ready' ? 'bg-slate-900 text-white border-slate-800' : ''
          }`}>
            <div className="flex justify-between items-start">
              <div>
                <h2 className={`text-[10px] font-bold uppercase tracking-[0.2em] mb-1 ${
                  activeStage === 'hackathon_ready' ? 'text-blue-300' : 'text-slate-400'
                }`}>
                  {activeStage === 'hackathon_ready' ? 'Spotlight Project' : activeStage === 'budget_check' ? 'Grant Allocation' : 'Strategic Focus'}
                </h2>
                <p className="font-display font-medium italic opacity-70">
                  {activeStage === 'budget_check' ? 'Financial Roadmap' : 'Milestone Detail'}
                </p>
              </div>
            </div>

            <div className="mt-8">
              {activeStage === 'budget_check' ? (
                currentEngagement?.budgetAmount == null ? (
                  <p className="text-lg font-medium text-slate-500">No budget amount recorded for this stage.</p>
                ) : (
                  <div className="flex items-baseline gap-2">
                    <span className="text-5xl font-display font-bold text-dssg-blue tracking-tighter">
                      ${currentEngagement.budgetAmount.toLocaleString()}
                    </span>
                    <span className="text-sm font-bold text-slate-300 uppercase tracking-widest">USD</span>
                  </div>
                )
              ) : activeStage === 'hackathon_ready' ? (
                <p className="text-3xl font-display font-bold text-white leading-tight">
                  {currentEngagement?.hackathonProject || 'No hackathon project recorded yet.'}
                </p>
              ) : currentEngagement?.notes ? (
                <p className="text-lg font-medium text-slate-700 leading-snug whitespace-pre-line">{currentEngagement.notes}</p>
              ) : (
                <p className="text-lg font-medium text-slate-500">
                  {currentEngagement ? 'No notes recorded for this stage.' : 'This stage has not started.'}
                </p>
              )}
            </div>
          </div>

          {/* Action Center (Bento: Large Square) */}
          <div className="col-span-12 lg:col-span-4 row-span-4 bento-card p-8 flex flex-col justify-between hover:border-blue-200 group">
             <div>
                <div className="flex items-center justify-between mb-8">
                  <h2 className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Stage Management</h2>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setStageLogTab('current')}
                      className={`px-3 py-1 text-[9px] font-bold uppercase rounded-lg transition-all ${
                        stageLogTab === 'current'
                          ? 'bg-dssg-blue text-white'
                          : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                      }`}
                    >
                      Current
                    </button>
                    <button
                      onClick={() => setStageLogTab('history')}
                      className={`px-3 py-1 text-[9px] font-bold uppercase rounded-lg transition-all ${
                        stageLogTab === 'history'
                          ? 'bg-dssg-blue text-white'
                          : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                      }`}
                    >
                      History
                    </button>
                  </div>
                </div>

                {stageLogTab === 'current' ? (
                  <div className="space-y-6">
                    <div className="space-y-2">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">Stage Logs</p>
                      <div className="max-h-40 overflow-y-auto space-y-2 bg-slate-50 p-3 rounded-xl border border-slate-100">
                        {currentLogs.length === 0 ? (
                          <p className="text-[10px] text-slate-400 italic">No logs yet</p>
                        ) : (
                          currentLogs.map((log, idx) => (
                            <div key={idx} className="text-[10px] bg-white p-2 rounded border border-slate-100">
                              <p className="text-[9px] font-bold uppercase tracking-widest text-slate-400">{LOG_KIND_LABEL[log.kind]}</p>
                              {log.text && <p className="text-slate-600 font-medium">{log.text}</p>}
                              <p className="text-[9px] text-slate-400 mt-1">{formatLogTime(log.at)}</p>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">Add Log Entry</p>
                      {isAdmin && (
                        <select
                          value={logKind}
                          onChange={(e) => setLogKind(e.target.value as LogKind)}
                          aria-label="Kind of log entry"
                          className="w-full p-2 bg-slate-50 border border-slate-100 rounded-xl text-xs font-medium outline-none focus:ring-2 focus:ring-blue-100"
                        >
                          <option value="note_added">Note</option>
                          <option value="session_held">Session held</option>
                        </select>
                      )}
                      <textarea
                        className="w-full h-20 p-3 bg-slate-50 border border-slate-100 rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-100 outline-none resize-none"
                        placeholder={logKind === 'session_held' ? 'What the session covered (optional)' : 'Document milestone or update...'}
                        value={newLogEntry}
                        onChange={(e) => setNewLogEntry(e.target.value)}
                      />
                      <button
                        onClick={() => void addStageLog(newLogEntry, isAdmin ? logKind : 'note_added')}
                        disabled={saving || (!newLogEntry.trim() && !(isAdmin && logKind === 'session_held'))}
                        className="w-full py-2 bg-dssg-orange text-white rounded-lg text-[10px] font-bold uppercase disabled:opacity-50 hover:bg-orange-600 transition-all"
                      >
                        {saving ? 'Saving...' : isAdmin && logKind === 'session_held' ? 'Log session' : 'Add Log'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 max-h-64 overflow-y-auto">
                    {engagements
                      .filter(e => e.status === 'completed')
                      .sort((a, b) => STAGES.findIndex(s => s.id === a.stage) - STAGES.findIndex(s => s.id === b.stage))
                      .map(engagement => (
                        <div key={engagement.id} className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                          <p className="text-[10px] font-bold text-dssg-blue uppercase tracking-wider mb-2">
                            {STAGES.find(s => s.id === engagement.stage)?.label}
                          </p>
                          <div className="space-y-2">
                            {(logs.get(engagement.id) ?? []).length === 0 ? (
                              <p className="text-[9px] text-slate-400 italic">No logs</p>
                            ) : (
                              (logs.get(engagement.id) ?? []).map((log, idx) => (
                                <div key={idx} className="text-[9px] bg-white p-2 rounded border border-slate-100">
                                  <p className="text-slate-600">{log.text || LOG_KIND_LABEL[log.kind]}</p>
                                  <p className="text-[8px] text-slate-400 mt-1">{formatLogTime(log.at)}</p>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      ))}
                  </div>
                )}
             </div>

          </div>

          {/* Pulse health for the stage the business is at (staff only). */}
          {isAdmin && live && (
            <div className="col-span-12 lg:col-span-5 row-span-2">
              <HealthCard engagementId={live.row.id} refreshKey={refreshKey} />
            </div>
          )}

        </div>

        {/* Staff workspace: stage change, partner message, impact story. */}
        {isAdmin && (
          <div className="mt-8 grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
            <StageTransition
              businessId={business.id}
              currentStage={live?.stage ?? null}
              onTransitioned={() => setRefreshKey(k => k + 1)}
            />
            {live ? (
              <>
                <EnvoyPanel engagementId={live.row.id} engagementIds={engagementIds} />
                <ChroniclePanel engagementId={membershipRow?.id ?? live.row.id} engagementIds={engagementIds} />
              </>
            ) : (
              <p className="lg:col-span-2 bento-card p-6 text-xs text-slate-500">
                Messages and the impact story become available once this business has a first stage.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Feed Detail Modal */}
      <AnimatePresence>
        {feedDetail && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setFeedDetail(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white rounded-2xl shadow-xl p-8"
            >
              <div className="mb-6">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">
                  {feedDetail.stageName}
                </p>
                <h3 className="text-2xl font-display font-bold text-dssg-blue">
                  {feedDetail.type === 'status' ? 'Status Update' : LOG_KIND_LABEL[feedDetail.logKind ?? 'note_added']}
                </h3>
              </div>

              <div className="space-y-4 mb-6">
                {feedDetail.type === 'status' ? (
                  <>
                    <div>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Current Status</p>
                      <div className={`inline-block px-4 py-2 rounded-lg font-bold text-[11px] uppercase ${
                        feedDetail.status === 'completed' ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' :
                        feedDetail.status === 'in_progress' ? 'bg-amber-50 text-amber-600 border border-amber-100' :
                        'bg-slate-50 text-slate-600 border border-slate-100'
                      }`}>
                        {feedDetail.status}
                      </div>
                    </div>
                    {feedDetail.engagement.notes && (
                      <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Notes</p>
                        <p className="text-sm text-slate-700 bg-slate-50 p-3 rounded-lg">{feedDetail.engagement.notes}</p>
                      </div>
                    )}
                  </>
                ) : (
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Log Entry</p>
                    <p className="text-sm text-slate-700 bg-slate-50 p-4 rounded-lg leading-relaxed">{feedDetail.text || 'No description recorded.'}</p>
                  </div>
                )}

                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Timestamp</p>
                  <p className="text-sm text-slate-600">
                    {feedDetail.timestamp ? new Date(feedDetail.timestamp).toLocaleString() : 'Time unknown'}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setFeedDetail(null)}
                className="w-full py-3 bg-dssg-blue text-white rounded-xl font-bold text-sm hover:bg-blue-700 transition-all"
              >
                Close
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
