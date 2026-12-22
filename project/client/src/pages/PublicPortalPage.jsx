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
import {
  SpotlightCard,
  LivePulseDot,
  StaggerReveal,
  StaggerItem,
} from '../components/MotionPrimitives';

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
      setError(err.message || 'Unable to load placement data.');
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
      navigate('/auth?next=/applications');
      return;
    }
    setTrackingId(opp.id);
    try {
      const res = await apiFetch(`/api/applications/from-opportunity/${opp.id}`, {
        method: 'POST',
      });
      setTrackedIds((prev) => new Set(prev).add(opp.id));
      setToast({ type: 'success', message: res.message || `${opp.company} added.` });
    } catch (err) {
      setToast({
        type: err.status === 409 ? 'info' : 'error',
        message: err.message || 'Could not track role.',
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

  const spotlightOpp = opportunities[0] || null;
  const remainingOpps = opportunities.slice(1);

  return (
    <div className="min-h-[100dvh] flex flex-col">
      {/* Minimal Frosted Navbar */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#071117]/70 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-400 to-emerald-600 flex items-center justify-center text-slate-950 shadow-md">
              <Compass size={19} weight="bold" />
            </div>
            <span className="font-display font-bold text-lg tracking-tight text-white">
              Intern<span className="text-teal-300">Track</span>
            </span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to={isAdmin ? '/admin' : '/auth?portal=admin'}
              className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium text-emerald-200 bg-emerald-500/12 hover:bg-emerald-500/22 border border-emerald-400/25 inline-flex items-center gap-1.5 transition"
            >
              <ShieldCheck size={16} weight="duotone" />
              <span>Admin</span>
            </Link>

            <Link
              to={isAuthenticated ? '/dashboard' : '/auth'}
              className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 inline-flex items-center gap-1.5 transition active:scale-[0.98]"
            >
              <span>{isAuthenticated ? `@${user.username}` : 'Sign In'}</span>
              <ArrowRight size={15} weight="bold" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Asymmetric Hero — High Contrast, Zero Filler */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-14 lg:pt-20 lg:pb-20">
          {error && (
            <div className="mb-6">
              <ErrorBanner message={error} onRetry={loadOverview} />
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Left Focal Headline */}
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.05] border border-white/[0.1] text-xs font-mono-num text-teal-200">
                <LivePulseDot />
                <span>{loading ? 'Syncing' : `${metrics.activeOpportunities} Live Roles`} · NUST SEECS</span>
              </div>

              <h1 className="font-display text-5xl sm:text-6xl font-bold tracking-tight text-white leading-[1.02]">
                Track internships.
                <span className="block text-teal-300 mt-1">Land offers.</span>
              </h1>

              <p className="text-base text-slate-300/85 max-w-md leading-relaxed">
                Curated roles, live interview schedules, and placement telemetry in one focused workspace.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to={isAuthenticated ? '/dashboard' : '/auth'}
                  className="px-6 py-3 rounded-xl text-sm font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 inline-flex items-center gap-2 transition active:scale-[0.98]"
                >
                  <span>{isAuthenticated ? 'Open Dashboard' : 'Enter Workspace'}</span>
                  <ArrowRight size={16} weight="bold" />
                </Link>

                <a
                  href="#opportunities"
                  className="px-5 py-3 rounded-xl text-sm font-semibold text-slate-200 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] transition"
                >
                  Browse Roles
                </a>
              </div>
            </div>

            {/* Right Focal Glass Telemetry Card */}
            <div className="lg:col-span-6">
              <SpotlightCard focal className="p-6 sm:p-7 space-y-6 group">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <LivePulseDot color="bg-teal-400" />
                    <span className="text-xs font-mono-num uppercase tracking-widest text-teal-200">
                      Cohort Placement Pulse
                    </span>
                  </div>
                  <span className="text-xs font-mono-num text-slate-400">
                    {metrics.totalApplications} tracked
                  </span>
                </div>

                {loading ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <SkeletonBlock className="h-24 rounded-xl" />
                    <SkeletonBlock className="h-24 rounded-xl" />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <KpiRingCard
                      label="Interview Rate"
                      value={`${metrics.interviewRate}%`}
                      percent={metrics.interviewRate}
                      icon={TrendUp}
                      accentColor="#2dd4bf"
                    />
                    <KpiRingCard
                      label="Offer Conversion"
                      value={`${metrics.offerRate}%`}
                      percent={metrics.offerRate}
                      sublabel={`${metrics.statusCounts.Offered} offers`}
                      icon={Sparkle}
                      accentColor="#34d399"
                    />
                  </div>
                )}

                {/* Minimal Stacked Pipeline Bar */}
                <div className="space-y-2.5 pt-2 border-t border-white/[0.08]">
                  <div className="h-2.5 w-full rounded-full bg-white/[0.07] overflow-hidden flex">
                    {[
                      { val: metrics.statusCounts.Offered, color: '#34d399' },
                      { val: metrics.statusCounts.Interview, color: '#209e91' },
                      { val: metrics.statusCounts['Under Review'], color: '#38bdf8' },
                      { val: metrics.statusCounts.Applied, color: '#64748b' },
                    ].map((seg, i) => {
                      const pct = metrics.totalApplications
                        ? (seg.val / metrics.totalApplications) * 100
                        : 0;
                      return (
                        <div
                          key={i}
                          style={{ width: `${pct}%`, backgroundColor: seg.color }}
                          className="h-full transition-all duration-500"
                        />
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num text-slate-400">
                    <span className="text-emerald-300">Offered {metrics.statusCounts.Offered}</span>
                    <span className="text-teal-300">Interview {metrics.statusCounts.Interview}</span>
                    <span className="text-sky-300">Review {metrics.statusCounts['Under Review']}</span>
                    <span>Applied {metrics.statusCounts.Applied}</span>
                  </div>
                </div>
              </SpotlightCard>
            </div>
          </div>
        </section>

        {/* Asymmetric Curated Opportunities Bento */}
        <section
          id="opportunities"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 space-y-6"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Open Internships
            </h2>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <MagnifyingGlass
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search role or company..."
                  className="pl-9 pr-3.5 py-2 rounded-xl text-sm glass-input w-56"
                />
              </div>
              <select
                aria-label="Filter by work mode"
                value={workMode}
                onChange={(e) => setWorkMode(e.target.value)}
                className="px-3 py-2 rounded-xl text-sm glass-input"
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
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              <GlassPanel className="md:col-span-8 p-6 h-48">
                <SkeletonBlock className="h-full w-full" />
              </GlassPanel>
              <GlassPanel className="md:col-span-4 p-6 h-48">
                <SkeletonBlock className="h-full w-full" />
              </GlassPanel>
            </div>
          ) : opportunities.length === 0 ? (
            <EmptyState
              icon={Briefcase}
              title="No matching roles"
              description="Clear your search or try another category."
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
                  Reset
                </button>
              }
            />
          ) : (
            <StaggerReveal className="grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* #1 Spotlight Featured Role (Asymmetric 7-col focal anchor) */}
              {spotlightOpp && (
                <StaggerItem className="md:col-span-7">
                  <SpotlightCard focal className="p-6 sm:p-7 h-full flex flex-col justify-between gap-6 group">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono-num uppercase tracking-widest text-teal-200 px-2.5 py-0.5 rounded-full bg-teal-400/15 border border-teal-400/30">
                          Spotlight · {spotlightOpp.category}
                        </span>
                        <span className="text-xs font-mono-num text-amber-200 inline-flex items-center gap-1">
                          <Clock size={14} />
                          Due {spotlightOpp.deadline}
                        </span>
                      </div>

                      <div>
                        <h3 className="font-display text-2xl sm:text-3xl font-bold text-white">
                          {spotlightOpp.company}
                        </h3>
                        <p className="text-base font-medium text-teal-100/90 mt-0.5">
                          {spotlightOpp.position}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        {spotlightOpp.stipend && (
                          <span className="text-lg font-display font-bold font-mono-num text-emerald-300">
                            {spotlightOpp.stipend}
                          </span>
                        )}
                        <span className="text-xs text-slate-300 inline-flex items-center gap-1">
                          <MapPin size={14} className="text-teal-300" />
                          {spotlightOpp.location} · {spotlightOpp.workMode}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {(spotlightOpp.tags || []).map((tag) => (
                          <span
                            key={tag}
                            className="text-[11px] px-2.5 py-0.5 rounded-md bg-white/[0.07] text-slate-200 border border-white/[0.1]"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="pt-4 border-t border-white/[0.1] flex items-center justify-between gap-3">
                      {spotlightOpp.applyUrl ? (
                        <a
                          href={spotlightOpp.applyUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-medium text-slate-200 hover:text-teal-300 inline-flex items-center gap-1"
                        >
                          <span>Careers</span>
                          <ArrowSquareOut size={14} />
                        </a>
                      ) : (
                        <span />
                      )}

                      <button
                        type="button"
                        disabled={trackingId === spotlightOpp.id || trackedIds.has(spotlightOpp.id)}
                        onClick={() => handleTrackOpportunity(spotlightOpp)}
                        className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer active:scale-[0.98] ${
                          trackedIds.has(spotlightOpp.id)
                            ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
                            : 'bg-teal-400 hover:bg-teal-300 text-slate-950'
                        }`}
                      >
                        {trackedIds.has(spotlightOpp.id) ? (
                          <>
                            <CheckCircle size={15} weight="fill" />
                            <span>Tracked</span>
                          </>
                        ) : (
                          <>
                            <BookmarkSimple size={15} weight="bold" />
                            <span>{trackingId === spotlightOpp.id ? 'Adding...' : 'Track Role'}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </SpotlightCard>
                </StaggerItem>
              )}

              {/* Compact High-Signal Role Tiles (5-col paired + 2-col grid below) */}
              {remainingOpps.map((opp, idx) => {
                const isTracked = trackedIds.has(opp.id);
                const colSpan = idx === 0 ? 'md:col-span-5' : 'md:col-span-6';
                return (
                  <StaggerItem key={opp.id} className={colSpan}>
                    <SpotlightCard className="p-5 h-full flex flex-col justify-between gap-4 group">
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h3 className="font-display text-lg font-bold text-white truncate">
                              {opp.company}
                            </h3>
                            <p className="text-sm text-slate-300 truncate">{opp.position}</p>
                          </div>
                          {opp.stipend && (
                            <span className="text-xs font-mono-num font-semibold text-teal-200 bg-teal-500/15 border border-teal-400/25 px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0">
                              {opp.stipend}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <MapPin size={13} className="text-teal-300" />
                            {opp.location} ({opp.workMode})
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono-num">
                            <Clock size={13} className="text-amber-300" />
                            {opp.deadline}
                          </span>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-white/[0.07] flex items-center justify-between gap-2">
                        <div className="flex flex-wrap gap-1.5">
                          {(opp.tags || []).slice(0, 2).map((tag) => (
                            <span
                              key={tag}
                              className="text-[11px] px-2 py-0.5 rounded bg-white/[0.05] text-slate-300"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>

                        <button
                          type="button"
                          disabled={trackingId === opp.id || isTracked}
                          onClick={() => handleTrackOpportunity(opp)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer active:scale-[0.98] shrink-0 ${
                            isTracked
                              ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
                              : 'bg-white/[0.08] hover:bg-teal-400 hover:text-slate-950 text-white'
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
                              <span>{trackingId === opp.id ? 'Adding...' : 'Track'}</span>
                            </>
                          )}
                        </button>
                      </div>
                    </SpotlightCard>
                  </StaggerItem>
                );
              })}
            </StaggerReveal>
          )}
        </section>

        {/* Sleek Single-Line Portal Switcher Dock */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
          <GlassPanel className="px-6 py-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <LivePulseDot color="bg-teal-400" />
              <span className="font-display font-semibold text-sm text-white">
                Ready to manage your pipeline?
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to={isAuthenticated ? '/dashboard' : '/auth'}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-teal-400 hover:bg-teal-300 text-slate-950 inline-flex items-center gap-1.5 transition"
              >
                <span>Student Workspace</span>
                <ArrowRight size={14} weight="bold" />
              </Link>
              <Link
                to={isAdmin ? '/admin' : '/auth?portal=admin'}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 border border-emerald-400/30 inline-flex items-center gap-1.5 transition"
              >
                <ShieldCheck size={15} weight="duotone" />
                <span>Admin Console</span>
              </Link>
            </div>
          </GlassPanel>
        </section>
      </main>

      <footer className="border-t border-white/[0.07] py-5 px-4 text-center text-xs text-slate-500">
        InternTrack · CS-344 MERN · Danyal Aqeel (503823)
      </footer>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
