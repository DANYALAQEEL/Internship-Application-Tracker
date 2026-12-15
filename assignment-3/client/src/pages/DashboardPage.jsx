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
      setToast({ type: 'success', message: `${payload.company} added to your pipeline.` });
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

  return (
    <AppShell
      title="Dashboard"
      subtitle="BlurAdmin-inspired frosted telemetry cockpit for your internship pipeline"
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
        <div className="space-y-6">
          {/* Row 1: 4 BlurAdmin Circular KPI Ring Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiRingCard
              label="Total Applications"
              value={s.total}
              percent={s.responseRate}
              sublabel={`${s.responseRate}% response rate`}
              icon={Briefcase}
              accentColor="#2dd4bf"
            />
            <KpiRingCard
              label="Interview Stage"
              value={s.interview}
              percent={s.interviewRate}
              sublabel={`${s.interviewRate}% reached interview`}
              icon={TrendUp}
              accentColor="#209e91"
            />
            <KpiRingCard
              label="Offers Received"
              value={s.offered}
              percent={s.offerRate}
              sublabel={`${s.offerRate}% offer conversion`}
              icon={Trophy}
              accentColor="#34d399"
            />
            <KpiRingCard
              label="Upcoming Rounds"
              value={s.upcomingInterviewsCount}
              percent={Math.min(100, s.upcomingInterviewsCount * 25)}
              sublabel={`${upcoming.length} total logged rounds`}
              icon={CalendarCheck}
              accentColor="#38bdf8"
            />
          </div>

          {/* Row 2: Pipeline Channels Donut + Application Velocity Area Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7">
              <StatusDonutPanel
                title="Pipeline Channels"
                subtitle="Live breakdown across all internship stages"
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
              <VelocityAreaChart timeline={s.timeline} title="Submission Velocity" />
            </div>
          </div>

          {/* Row 3: Upcoming Interview Feed + Recent Applications */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <GlassPanel className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-slate-200">
                      Interview Feed
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">Scheduled &amp; recent rounds</p>
                  </div>
                  <Link
                    to="/interviews"
                    className="text-xs font-medium text-teal-300 hover:text-teal-200 inline-flex items-center gap-1"
                  >
                    <span>All rounds</span>
                    <ArrowRight size={13} />
                  </Link>
                </div>

                {upcoming.length === 0 ? (
                  <p className="text-xs text-slate-400 py-8 text-center">
                    No interview rounds logged yet. Open any application to schedule one.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {upcoming.slice(0, 4).map((iv) => (
                      <div
                        key={iv.id}
                        className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.07] flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <p className="text-sm font-semibold text-white truncate">
                            {iv.company} — {iv.round}
                          </p>
                          <p className="text-xs text-slate-400 truncate">{iv.position}</p>
                          <p className="text-[11px] font-mono-num text-teal-300 inline-flex items-center gap-1">
                            <Clock size={12} />
                            {new Date(iv.scheduledAt).toLocaleDateString()} · {iv.mode}
                          </p>
                        </div>
                        <StatusBadge status={iv.outcome} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </GlassPanel>

            <GlassPanel className="lg:col-span-7 p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-slate-200">
                    Recent Applications
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">Latest entries in your tracker</p>
                </div>
                <Link
                  to="/applications"
                  className="text-xs font-medium text-teal-300 hover:text-teal-200 inline-flex items-center gap-1"
                >
                  <span>Manage all</span>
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
          </div>
        </div>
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
