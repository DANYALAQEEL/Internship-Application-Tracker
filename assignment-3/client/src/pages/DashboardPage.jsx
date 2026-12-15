import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  TrendUp,
  Trophy,
  CalendarCheck,
  Plus,
  ArrowRight,
  Clock,
  VideoCamera,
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [appsData, ivData] = await Promise.all([
        apiFetch('/api/applications?sort=newest'),
        apiFetch('/api/applications/interviews/upcoming'),
      ]);
      setApplications(appsData.applications || []);
      setStats(appsData.stats);
      setUpcoming(ivData.interviews || []);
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
    applied: 0,
    underReview: 0,
    interview: 0,
    offered: 0,
    rejected: 0,
    responseRate: 0,
    interviewRate: 0,
    offerRate: 0,
    upcomingInterviewsCount: 0,
    timeline: [],
  };

  const nextScheduled =
    upcoming.find((iv) => iv.outcome === 'Scheduled') || upcoming[0] || null;

  return (
    <AppShell
      title="Dashboard"
      actions={
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 inline-flex items-center gap-1.5 transition cursor-pointer active:scale-[0.98]"
        >
          <Plus size={16} weight="bold" />
          <span>Add Application</span>
        </button>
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
          {/* HERO FOCAL SPOTLIGHT — Immediate Visual Anchor */}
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

          {/* Row 1: 4 BlurAdmin Circular KPI Ring Cards */}
          <StaggerItem className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiRingCard
              label="Total Applied"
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
              label="Upcoming"
              value={s.upcomingInterviewsCount}
              percent={Math.min(100, s.upcomingInterviewsCount * 25)}
              sublabel={`${upcoming.length} logged`}
              icon={CalendarCheck}
              accentColor="#38bdf8"
            />
          </StaggerItem>

          {/* Row 2: Pipeline Channels Donut + Submission Velocity */}
          <StaggerItem className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7">
              <StatusDonutPanel
                title="Pipeline Channels"
                total={s.total}
                counts={{
                  Applied: s.applied,
                  'Under Review': s.underReview,
                  Interview: s.interview,
                  Offered: s.offered,
                  Rejected: s.rejected,
                }}
              />
            </div>
            <div className="lg:col-span-5">
              <VelocityAreaChart timeline={s.timeline} title="Velocity" />
            </div>
          </StaggerItem>

          {/* Row 3: Clean Recent Applications Table */}
          <StaggerItem>
            <GlassPanel className="p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-slate-100">
                  Recent Applications
                </h3>
                <Link
                  to="/applications"
                  className="text-xs font-medium text-teal-300 hover:text-teal-200 inline-flex items-center gap-1"
                >
                  <span>View all</span>
                  <ArrowRight size={13} />
                </Link>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-slate-400">
                      <th className="py-2.5 pr-3">Company</th>
                      <th className="py-2.5 px-3">Position</th>
                      <th className="py-2.5 px-3">Applied</th>
                      <th className="py-2.5 pl-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] text-sm">
                    {applications.slice(0, 5).map((app) => (
                      <tr key={app.id} className="hover:bg-white/[0.03] transition">
                        <td className="py-3 pr-3 font-semibold text-white whitespace-nowrap">
                          {app.company}
                        </td>
                        <td className="py-3 px-3 text-slate-300">{app.position}</td>
                        <td className="py-3 px-3 font-mono-num text-xs text-slate-400 whitespace-nowrap">
                          {app.applicationDate}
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
