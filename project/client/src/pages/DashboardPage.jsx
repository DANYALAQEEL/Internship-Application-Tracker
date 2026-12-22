import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  TrendUp,
  Trophy,
  CheckSquareOffset,
  Plus,
  ArrowRight,
  Clock,
  VideoCamera,
  BellRinging,
} from '@phosphor-icons/react';
import { apiFetch } from '../lib/api';
import { AppShell } from '../components/AppShell';
import {
  GlassPanel,
  KpiRingCard,
  StatusBadge,
  DashboardSkeleton,
  ErrorBanner,
  ToastBanner,
} from '../components/GlassUI';
import { StatusDonutPanel, VelocityAreaChart } from '../components/Charts';
import { ResumeAnalyticsPanel } from '../components/ResumeAnalyticsPanel';
import { ApplicationModal } from '../components/ApplicationModal';
import {
  SpotlightCard,
  LivePulseDot,
  StaggerReveal,
  StaggerItem,
} from '../components/MotionPrimitives';

export function DashboardPage() {
  const [applications, setApplications] = useState([]);
  const [stats, setStats] = useState(null);
  const [upcoming, setUpcoming] = useState([]);
  const [resumeAnalytics, setResumeAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [appsData, ivData, resAnalytics] = await Promise.all([
        apiFetch('/api/applications?sort=newest'),
        apiFetch('/api/applications/interviews/upcoming'),
        apiFetch('/api/checklists/analytics/resumes'),
      ]);
      setApplications(appsData.applications || []);
      setStats(appsData.stats);
      setUpcoming(ivData.interviews || []);
      setResumeAnalytics(resAnalytics);
    } catch (err) {
      setError(err.message || 'Unable to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (payload) => {
    setSubmitting(true);
    try {
      await apiFetch('/api/applications', { method: 'POST', body: payload });
      setModalOpen(false);
      setToast({ type: 'success', message: `${payload.company} added.` });
      await loadData();
    } finally {
      setSubmitting(false);
    }
  };

  const s = stats || {
    total: 0,
    wishlist: 0,
    applied: 0,
    onlineAssessment: 0,
    underReview: 0,
    interview: 0,
    offered: 0,
    rejected: 0,
    responseRate: 0,
    interviewRate: 0,
    offerRate: 0,
    avgReadiness: 0,
    urgentRemindersCount: 0,
    upcomingInterviewsCount: 0,
    timeline: [],
  };

  const nextScheduled =
    upcoming.find((iv) => iv.outcome === 'Scheduled') || upcoming[0] || null;

  return (
    <AppShell
      title="Dashboard"
      actions={
        <div className="flex items-center gap-2">
          {s.urgentRemindersCount > 0 && (
            <Link
              to="/reminders"
              className="px-3 py-2 rounded-xl text-xs font-semibold bg-rose-500/18 hover:bg-rose-500/28 text-rose-200 border border-rose-400/35 inline-flex items-center gap-1.5 transition"
            >
              <BellRinging size={15} weight="fill" />
              <span>{s.urgentRemindersCount} Urgent</span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 inline-flex items-center gap-1.5 transition cursor-pointer active:scale-[0.98]"
          >
            <Plus size={16} weight="bold" />
            <span>Add Application</span>
          </button>
        </div>
      }
    >
      {error && (
        <div className="mb-5">
          <ErrorBanner message={error} onRetry={loadData} />
        </div>
      )}

      {loading ? (
        <DashboardSkeleton />
      ) : (
        <StaggerReveal className="space-y-6">
          {nextScheduled && (
            <StaggerItem>
              <SpotlightCard focal className="p-5 sm:p-6 group">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="inline-flex items-center gap-2 text-[11px] font-mono-num uppercase tracking-widest text-teal-200">
                      <LivePulseDot color="bg-teal-300" />
                      <span>Next Priority Focus</span>
                    </div>
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-white truncate">
                      {nextScheduled.company}{' '}
                      <span className="text-teal-300 font-semibold">— {nextScheduled.round}</span>
                    </h2>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
                      <span className="font-mono-num inline-flex items-center gap-1.5 text-teal-200">
                        <Clock size={14} />
                        {new Date(nextScheduled.scheduledAt).toLocaleString()}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <VideoCamera size={14} className="text-sky-300" />
                        {nextScheduled.mode}
                      </span>
                      {nextScheduled.interviewer && (
                        <span className="text-slate-400">{nextScheduled.interviewer}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <StatusBadge status={nextScheduled.outcome} />
                    <Link
                      to="/interviews"
                      className="px-4 py-2 rounded-xl text-xs font-semibold bg-teal-400 hover:bg-teal-300 text-slate-950 inline-flex items-center gap-1.5 transition"
                    >
                      <span>Schedule</span>
                      <ArrowRight size={14} weight="bold" />
                    </Link>
                  </div>
                </div>
              </SpotlightCard>
            </StaggerItem>
          )}

          {/* Row 1: 4 Circular KPI Ring Cards */}
          <StaggerItem className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiRingCard
              label="Total Tracked"
              value={s.total}
              percent={s.responseRate}
              sublabel={`${s.responseRate}% response`}
              icon={Briefcase}
              accentColor="#2dd4bf"
            />
            <KpiRingCard
              label="Interviews"
              value={s.interview}
              percent={s.interviewRate}
              sublabel={`${s.interviewRate}% conversion`}
              icon={TrendUp}
              accentColor="#209e91"
            />
            <KpiRingCard
              label="Offers"
              value={s.offered}
              percent={s.offerRate}
              sublabel={`${s.offerRate}% rate`}
              icon={Trophy}
              accentColor="#34d399"
            />
            <KpiRingCard
              label="Docs Readiness"
              value={`${s.avgReadiness}%`}
              percent={s.avgReadiness}
              sublabel={`${s.urgentRemindersCount} urgent alerts`}
              icon={CheckSquareOffset}
              accentColor="#38bdf8"
            />
          </StaggerItem>

          {/* Row 2: Pipeline Channels Donut + Resume Version Conversion */}
          <StaggerItem className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7">
              <StatusDonutPanel
                title="Pipeline Stages"
                total={s.total}
                counts={{
                  Wishlist: s.wishlist,
                  Applied: s.applied,
                  'Online Assessment': s.onlineAssessment,
                  'Under Review': s.underReview,
                  Interview: s.interview,
                  Offered: s.offered,
                  Rejected: s.rejected,
                }}
              />
            </div>
            <div className="lg:col-span-5">
              <ResumeAnalyticsPanel analytics={resumeAnalytics} />
            </div>
          </StaggerItem>

          {/* Row 3: Submission Velocity + Recent Applications */}
          <StaggerItem className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5">
              <VelocityAreaChart timeline={s.timeline} title="Velocity" />
            </div>

            <GlassPanel className="lg:col-span-7 p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-slate-100">
                  Recent Pipeline Entries
                </h3>
                <Link
                  to="/applications"
                  className="text-xs font-medium text-teal-300 hover:text-teal-200 inline-flex items-center gap-1"
                >
                  <span>Open Kanban</span>
                  <ArrowRight size={13} />
                </Link>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-slate-400">
                      <th className="py-2.5 pr-3">Company</th>
                      <th className="py-2.5 px-3">Position</th>
                      <th className="py-2.5 px-3">Ready</th>
                      <th className="py-2.5 pl-3 text-right">Stage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] text-sm">
                    {applications.slice(0, 5).map((app) => (
                      <tr key={app.id} className="hover:bg-white/[0.03] transition">
                        <td className="py-3 pr-3 font-semibold text-white whitespace-nowrap">
                          {app.company}
                        </td>
                        <td className="py-3 px-3 text-slate-300">{app.position}</td>
                        <td className="py-3 px-3 font-mono-num text-xs text-teal-300 whitespace-nowrap">
                          {app.checklistSummary?.percent ?? 0}%
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <StatusBadge status={app.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </GlassPanel>
          </StaggerItem>
        </StaggerReveal>
      )}

      <ApplicationModal
        open={modalOpen}
        initialData={null}
        onClose={() => setModalOpen(false)}
        onSubmit={handleCreate}
        submitting={submitting}
      />

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </AppShell>
  );
}
