import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Compass,
  ArrowRight,
  ShieldCheck,
  MagnifyingGlass,
  MapPin,
  Clock,
  BookmarkSimple,
  ArrowSquareOut,
  CheckCircle,
  Briefcase,
  TrendUp,
  UsersThree,
  Sparkle,
} from '@phosphor-icons/react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import {
  GlassPanel,
  KpiRingCard,
  SkeletonBlock,
  ErrorBanner,
  EmptyState,
  ToastBanner,
} from '../components/GlassUI';

export function PublicPortalPage() {
  const { user, isAuthenticated, isAdmin } = useAuth();
  const navigate = useNavigate();

  const [overview, setOverview] = useState(null);
  const [opportunities, setOpportunities] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [boardLoading, setBoardLoading] = useState(false);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [workMode, setWorkMode] = useState('All');
  const [trackingId, setTrackingId] = useState(null);
  const [trackedIds, setTrackedIds] = useState(() => new Set());
  const [toast, setToast] = useState(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch('/api/public/overview');
      setOverview(data.metrics);
      setCategories(data.categories || []);
      setOpportunities(data.featuredOpportunities || []);
    } catch (err) {
      setError(err.message || 'Unable to load public placement data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setBoardLoading(true);
      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set('q', search.trim());
        if (category !== 'All') params.set('category', category);
        if (workMode !== 'All') params.set('workMode', workMode);
        const data = await apiFetch(`/api/public/opportunities?${params.toString()}`, {
          signal: controller.signal,
        });
        setOpportunities(data.opportunities || []);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message || 'Unable to filter opportunities.');
        }
      } finally {
        setBoardLoading(false);
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, category, workMode]);

  const handleTrackOpportunity = async (opp) => {
    if (!isAuthenticated) {
      navigate(`/auth?next=/applications`);
      return;
    }
    setTrackingId(opp.id);
    try {
      const res = await apiFetch(`/api/applications/from-opportunity/${opp.id}`, {
        method: 'POST',
      });
      setTrackedIds((prev) => new Set(prev).add(opp.id));
      setToast({ type: 'success', message: res.message || `${opp.company} added to your tracker.` });
    } catch (err) {
      setToast({
        type: err.status === 409 ? 'info' : 'error',
        message: err.message || 'Could not track opportunity.',
      });
    } finally {
      setTrackingId(null);
    }
  };

  const metrics = overview || {
    totalStudents: 0,
    totalApplications: 0,
    activeOpportunities: 0,
    interviewRate: 0,
    offerRate: 0,
    statusCounts: { Applied: 0, 'Under Review': 0, Interview: 0, Offered: 0, Rejected: 0 },
  };

  return (
    <div className="min-h-[100dvh] flex flex-col">
      {/* Frosted Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#081319]/75 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-400 to-emerald-600 flex items-center justify-center text-slate-950 shadow-md">
              <Compass size={19} weight="bold" />
            </div>
            <div className="leading-none">
              <span className="font-display font-bold text-lg tracking-tight text-white">
                Intern<span className="text-teal-300">Track</span>
              </span>
              <span className="hidden sm:block text-[10px] font-mono-num uppercase tracking-widest text-slate-400">
                NUST SEECS · Placement Hub
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
            <a href="#opportunities" className="hover:text-teal-300 transition">
              Open Internships
            </a>
            <a href="#portals" className="hover:text-teal-300 transition">
              Portals
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to={isAdmin ? '/admin' : '/auth?portal=admin'}
              className="px-3 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium text-emerald-200 bg-emerald-500/12 hover:bg-emerald-500/20 border border-emerald-400/25 inline-flex items-center gap-1.5 transition"
            >
              <ShieldCheck size={16} weight="duotone" />
              <span>Admin Portal</span>
            </Link>

            <Link
              to={isAuthenticated ? '/dashboard' : '/auth'}
              className="px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 inline-flex items-center gap-1.5 transition active:scale-[0.98]"
            >
              <span>{isAuthenticated ? `Workspace (${user.username})` : 'Student Sign In'}</span>
              <ArrowRight size={15} weight="bold" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Asymmetric Split Hero */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 lg:pt-16 lg:pb-20">
          {error && (
            <div className="mb-6">
              <ErrorBanner message={error} onRetry={loadOverview} />
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Left Editorial Column */}
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-teal-500/12 border border-teal-400/25 text-xs font-medium text-teal-200">
                <Sparkle size={14} weight="fill" className="text-teal-300" />
                <span>CS-344 Full-Stack MERN Platform · Live MongoDB Telemetry</span>
              </div>

              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white leading-[1.08]">
                Navigate every internship from{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-300 to-emerald-300">
                  application to offer.
                </span>
              </h1>

              <p className="text-base text-slate-300/90 leading-relaxed max-w-xl">
                Explore curated software, AI, and security internships vetted by the Career
                Placement Office, track your personal pipeline with interview round schedules, and
                analyze placement conversion in real time.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to={isAuthenticated ? '/dashboard' : '/auth'}
                  className="px-5 py-3 rounded-xl text-sm font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 inline-flex items-center gap-2 transition shadow-lg shadow-teal-950/40 active:scale-[0.98]"
                >
                  <Briefcase size={18} weight="bold" />
                  <span>{isAuthenticated ? 'Open My Dashboard' : 'Launch Student Workspace'}</span>
                  <ArrowRight size={16} weight="bold" />
                </Link>

                <Link
                  to={isAdmin ? '/admin' : '/auth?portal=admin'}
                  className="px-5 py-3 rounded-xl text-sm font-semibold text-white bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.12] inline-flex items-center gap-2 transition active:scale-[0.98]"
                >
                  <ShieldCheck size={18} weight="duotone" className="text-emerald-300" />
                  <span>Go to Admin Dashboard</span>
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-white/[0.08] max-w-lg">
                <div>
                  <p className="text-2xl font-display font-bold font-mono-num text-white">
                    {loading ? '—' : metrics.activeOpportunities}
                  </p>
                  <p className="text-xs text-slate-400">Open Roles</p>
                </div>
                <div>
                  <p className="text-2xl font-display font-bold font-mono-num text-teal-300">
                    {loading ? '—' : `${metrics.interviewRate}%`}
                  </p>
                  <p className="text-xs text-slate-400">Interview Rate</p>
                </div>
                <div>
                  <p className="text-2xl font-display font-bold font-mono-num text-emerald-300">
                    {loading ? '—' : metrics.totalApplications}
                  </p>
                  <p className="text-xs text-slate-400">Tracked Apps</p>
                </div>
              </div>
            </div>

            {/* Right Live Frosted Cockpit Preview (BlurAdmin aesthetic) */}
            <div className="lg:col-span-6">
              <GlassPanel strong className="p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between border-b border-white/[0.08] pb-3.5">
                  <div>
                    <p className="text-[11px] font-mono-num uppercase tracking-widest text-teal-300">
                      Live Cohort Telemetry
                    </p>
                    <h2 className="font-display text-base font-bold text-white mt-0.5">
                      SEECS Placement Pulse
                    </h2>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-mono-num text-emerald-300 bg-emerald-500/12 border border-emerald-400/25 px-2.5 py-1 rounded-full">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    MongoDB Live
                  </span>
                </div>

                {loading ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <SkeletonBlock className="h-24 rounded-xl" />
                    <SkeletonBlock className="h-24 rounded-xl" />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <KpiRingCard
                      label="Interview Conversion"
                      value={`${metrics.interviewRate}%`}
                      percent={metrics.interviewRate}
                      sublabel="Cohort average"
                      icon={TrendUp}
                      accentColor="#2dd4bf"
                    />
                    <KpiRingCard
                      label="Active Students"
                      value={metrics.totalStudents}
                      percent={Math.min(100, metrics.offerRate + 40)}
                      sublabel={`${metrics.statusCounts.Offered} offers logged`}
                      icon={UsersThree}
                      accentColor="#34d399"
                    />
                  </div>
                )}

                {/* Pipeline Breakdown Bars */}
                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.07] space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold uppercase tracking-wider text-slate-300">
                      Anonymized Pipeline Distribution
                    </span>
                    <span className="font-mono-num text-slate-400">
                      {metrics.totalApplications} records
                    </span>
                  </div>
                  {[
                    { label: 'Interview & Offered', val: metrics.statusCounts.Interview + metrics.statusCounts.Offered, color: '#2dd4bf' },
                    { label: 'Under Review', val: metrics.statusCounts['Under Review'], color: '#38bdf8' },
                    { label: 'Applied', val: metrics.statusCounts.Applied, color: '#94a3b8' },
                  ].map((row) => {
                    const pct = metrics.totalApplications
                      ? Math.round((row.val / metrics.totalApplications) * 100)
                      : 0;
                    return (
                      <div key={row.label} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-300">{row.label}</span>
                          <span className="font-mono-num text-slate-300">{pct}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{ width: `${pct}%`, backgroundColor: row.color }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </GlassPanel>
            </div>
          </div>
        </section>

        {/* Public Curated Internship Opportunities Board */}
        <section
          id="opportunities"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 space-y-6"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-mono-num uppercase tracking-widest text-teal-300">
                Public Opportunity Board
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
                Curated Internships Open Now
              </h2>
              <p className="text-sm text-slate-400 mt-1">
                Published by the Career Placement Office. Track any role into your personal
                workspace in one click.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <MagnifyingGlass
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search company, stack, city..."
                  className="pl-9 pr-3.5 py-2 rounded-xl text-sm glass-input w-60"
                />
              </div>
              <select
                aria-label="Filter by work mode"
                value={workMode}
                onChange={(e) => setWorkMode(e.target.value)}
                className="px-3.5 py-2 rounded-xl text-sm glass-input"
              >
                <option value="All">All Modes</option>
                <option value="Remote">Remote</option>
                <option value="Hybrid">Hybrid</option>
                <option value="Onsite">Onsite</option>
              </select>
            </div>
          </div>

          {/* Category filter pills */}
          <div className="flex flex-wrap items-center gap-2">
            {['All', ...categories].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                  category === cat
                    ? 'bg-teal-400 text-slate-950 font-semibold'
                    : 'bg-white/[0.05] text-slate-300 border border-white/[0.08] hover:bg-white/[0.1]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {boardLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3].map((i) => (
                <GlassPanel key={i} className="p-5 space-y-3">
                  <SkeletonBlock className="h-5 w-32" />
                  <SkeletonBlock className="h-4 w-48" />
                  <SkeletonBlock className="h-16 w-full" />
                </GlassPanel>
              ))}
            </div>
          ) : opportunities.length === 0 ? (
            <EmptyState
              icon={Briefcase}
              title="No matching internship postings"
              description="Try clearing your search query or switching to a different category."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setCategory('All');
                    setWorkMode('All');
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-teal-400 text-slate-950 cursor-pointer"
                >
                  Reset Filters
                </button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {opportunities.map((opp) => {
                const isTracked = trackedIds.has(opp.id);
                return (
                  <GlassPanel
                    key={opp.id}
                    className="p-5 flex flex-col justify-between gap-4 hover:border-teal-400/30 transition-colors"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-xs font-mono-num uppercase tracking-wider text-teal-300">
                            {opp.category}
                          </span>
                          <h3 className="font-display text-lg font-bold text-white mt-0.5">
                            {opp.company}
                          </h3>
                          <p className="text-sm font-medium text-slate-200">{opp.position}</p>
                        </div>
                        {opp.featured && (
                          <span className="text-[10px] font-mono-num uppercase px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 shrink-0">
                            Featured
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-300/85 leading-relaxed line-clamp-3">
                        {opp.description}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={14} className="text-teal-300" />
                          {opp.location} ({opp.workMode})
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono-num">
                          <Clock size={14} className="text-amber-300" />
                          Due {opp.deadline}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {opp.stipend && (
                          <span className="text-[11px] font-mono-num px-2 py-0.5 rounded-md bg-teal-500/15 text-teal-200 border border-teal-400/20">
                            {opp.stipend}
                          </span>
                        )}
                        {(opp.tags || []).map((tag) => (
                          <span
                            key={tag}
                            className="text-[11px] px-2 py-0.5 rounded-md bg-white/[0.05] text-slate-300 border border-white/[0.08]"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-2">
                      {opp.applyUrl ? (
                        <a
                          href={opp.applyUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-medium text-slate-300 hover:text-teal-300 inline-flex items-center gap-1 transition"
                        >
                          <span>Careers Page</span>
                          <ArrowSquareOut size={14} />
                        </a>
                      ) : (
                        <span className="text-xs text-slate-500">Direct portal</span>
                      )}

                      <button
                        type="button"
                        disabled={trackingId === opp.id || isTracked}
                        onClick={() => handleTrackOpportunity(opp)}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer active:scale-[0.98] ${
                          isTracked
                            ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
                            : 'bg-teal-400/90 hover:bg-teal-300 text-slate-950'
                        }`}
                      >
                        {isTracked ? (
                          <>
                            <CheckCircle size={14} weight="fill" />
                            <span>Tracked</span>
                          </>
                        ) : (
                          <>
                            <BookmarkSimple size={14} weight="bold" />
                            <span>{trackingId === opp.id ? 'Adding...' : 'Track Role'}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </GlassPanel>
                );
              })}
            </div>
          )}
        </section>

        {/* Role-Aware Portal Entry Strip */}
        <section id="portals" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <GlassPanel className="p-6 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <span className="text-xs font-mono-num uppercase tracking-widest text-teal-300">
                  Student Role
                </span>
                <h3 className="font-display text-xl font-bold text-white">
                  Personal Internship Workspace
                </h3>
                <p className="text-sm text-slate-300/85">
                  Manage your private applications, update statuses inline, log multi-round
                  interview schedules, and export a printable summary report.
                </p>
              </div>
              <div>
                <Link
                  to={isAuthenticated ? '/dashboard' : '/auth'}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-teal-400 hover:bg-teal-300 text-slate-950 transition"
                >
                  <span>Enter Student Dashboard</span>
                  <ArrowRight size={16} weight="bold" />
                </Link>
              </div>
            </GlassPanel>

            <GlassPanel className="p-6 flex flex-col justify-between gap-4 border-emerald-400/20">
              <div className="space-y-2">
                <span className="text-xs font-mono-num uppercase tracking-widest text-emerald-300">
                  Admin / Advisor Role
                </span>
                <h3 className="font-display text-xl font-bold text-white">
                  Career Placement Admin Dashboard
                </h3>
                <p className="text-sm text-slate-300/85">
                  Monitor cohort-wide placement conversion, publish curated internship listings to
                  the public board above, and manage student/admin roles.
                </p>
              </div>
              <div>
                <Link
                  to={isAdmin ? '/admin' : '/auth?portal=admin'}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/35 transition"
                >
                  <ShieldCheck size={17} weight="duotone" />
                  <span>Open Admin Portal</span>
                  <ArrowRight size={16} weight="bold" />
                </Link>
              </div>
            </GlassPanel>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/[0.08] py-6 px-4 text-center text-xs text-slate-400">
        InternTrack · CS-344 Web Engineering Assignment 3 (MERN Stack) · Danyal Aqeel (503823)
      </footer>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
