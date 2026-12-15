import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldWarning,
  UsersThree,
  Briefcase,
  TrendUp,
  Megaphone,
  Plus,
  Trash,
  ArrowRight,
  CheckCircle,
} from '@phosphor-icons/react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { AppShell } from '../components/AppShell';
import {
  GlassPanel,
  KpiRingCard,
  StatusBadge,
  DashboardSkeleton,
  ErrorBanner,
  ToastBanner,
} from '../components/GlassUI';
import { StatusDonutPanel, TopCompaniesBarChart } from '../components/Charts';

const CATEGORIES = [
  'Software Engineering',
  'AI & Data',
  'Frontend & UI',
  'DevOps & Cloud',
  'QA & Security',
];

const EMPTY_OPP = {
  company: '',
  position: '',
  location: 'Islamabad',
  workMode: 'Hybrid',
  category: 'Software Engineering',
  stipend: 'PKR 75,000/mo',
  deadline: '2027-02-15',
  applyUrl: 'https://example.com/careers',
  description: '',
  tagsText: 'React, Node.js, MongoDB',
  featured: true,
};

export function AdminPortalPage() {
  const { user, isAdmin } = useAuth();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  const [showOppForm, setShowOppForm] = useState(false);
  const [oppForm, setOppForm] = useState(EMPTY_OPP);
  const [publishing, setPublishing] = useState(false);

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch('/api/admin/overview');
      setOverview(data);
    } catch (err) {
      setError(err.message || 'Unable to load admin cohort data.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  if (!isAdmin) {
    return (
      <AppShell title="Admin Portal" subtitle="Role-aware access control">
        <GlassPanel strong className="max-w-xl mx-auto mt-10 p-8 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/15 border border-rose-400/30 flex items-center justify-center text-rose-400">
            <ShieldWarning size={30} weight="duotone" />
          </div>
          <h2 className="font-display text-2xl font-bold text-white">
            403 — Admin Role Required
          </h2>
          <p className="text-sm text-slate-300">
            You are signed in as <span className="font-mono-num text-teal-300">@{user?.username}</span>{' '}
            with the <span className="font-semibold text-white">{user?.role}</span> role. Only
            Career Placement Office admins can access cohort analytics and publish public
            internship postings.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to="/dashboard"
              className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-white/[0.07] hover:bg-white/[0.12] text-white border border-white/[0.1] transition"
            >
              Return to Student Dashboard
            </Link>
            <Link
              to="/auth?portal=admin"
              className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-emerald-400 hover:bg-emerald-300 text-slate-950 inline-flex items-center gap-1.5 transition"
            >
              <span>Switch to Admin Demo</span>
              <ArrowRight size={15} weight="bold" />
            </Link>
          </div>
        </GlassPanel>
      </AppShell>
    );
  }

  const handlePublishOpportunity = async (e) => {
    e.preventDefault();
    setPublishing(true);
    try {
      const tags = oppForm.tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 5);

      await apiFetch('/api/admin/opportunities', {
        method: 'POST',
        body: {
          company: oppForm.company,
          position: oppForm.position,
          location: oppForm.location,
          workMode: oppForm.workMode,
          category: oppForm.category,
          stipend: oppForm.stipend,
          deadline: oppForm.deadline,
          applyUrl: oppForm.applyUrl,
          description: oppForm.description,
          tags,
          featured: oppForm.featured,
        },
      });
      setOppForm(EMPTY_OPP);
      setShowOppForm(false);
      setToast({ type: 'success', message: 'Published to Public Internship Board.' });
      await loadAdminData();
    } catch (err) {
      setToast({ type: 'error', message: err.message || 'Could not publish opportunity.' });
    } finally {
      setPublishing(false);
    }
  };

  const handleDeleteOpportunity = async (opp) => {
    try {
      await apiFetch(`/api/admin/opportunities/${opp.id}`, { method: 'DELETE' });
      setToast({ type: 'info', message: `Removed ${opp.company} posting.` });
      await loadAdminData();
    } catch (err) {
      setToast({ type: 'error', message: err.message || 'Delete failed.' });
    }
  };

  const handleRoleToggle = async (targetUser) => {
    const nextRole = targetUser.role === 'admin' ? 'student' : 'admin';
    try {
      await apiFetch(`/api/admin/users/${targetUser.id}/role`, {
        method: 'PATCH',
        body: { role: nextRole },
      });
      setToast({
        type: 'success',
        message: `Updated @${targetUser.username} to ${nextRole}.`,
      });
      await loadAdminData();
    } catch (err) {
      setToast({ type: 'error', message: err.message || 'Role update failed.' });
    }
  };

  const summary = overview?.summary;

  return (
    <AppShell
      title="Career Placement Admin Portal"
      subtitle="Role-protected cohort analytics, user permissions, and public board publishing"
      actions={
        <button
          type="button"
          onClick={() => setShowOppForm((v) => !v)}
          className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 inline-flex items-center gap-1.5 transition cursor-pointer"
        >
          <Plus size={16} weight="bold" />
          <span>{showOppForm ? 'Close Form' : 'Publish Opportunity'}</span>
        </button>
      }
    >
      {error && (
        <div className="mb-5">
          <ErrorBanner message={error} onRetry={loadAdminData} />
        </div>
      )}

      {loading || !summary ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-6">
          {/* Publish Public Opportunity Drawer */}
          {showOppForm && (
            <GlassPanel strong className="p-6 border-emerald-400/30">
              <div className="mb-4">
                <h2 className="font-display text-lg font-bold text-white">
                  Publish Curated Internship to Public Board
                </h2>
                <p className="text-xs text-slate-400">
                  Immediately visible to visitors on the Public Interface (`/`) and 1-click
                  trackable by students.
                </p>
              </div>
              <form onSubmit={handlePublishOpportunity} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <input
                    required
                    type="text"
                    value={oppForm.company}
                    onChange={(e) => setOppForm({ ...oppForm, company: e.target.value })}
                    placeholder="Company name *"
                    className="px-3.5 py-2.5 rounded-xl text-sm glass-input"
                  />
                  <input
                    required
                    type="text"
                    value={oppForm.position}
                    onChange={(e) => setOppForm({ ...oppForm, position: e.target.value })}
                    placeholder="Role title *"
                    className="px-3.5 py-2.5 rounded-xl text-sm glass-input"
                  />
                  <input
                    required
                    type="text"
                    value={oppForm.location}
                    onChange={(e) => setOppForm({ ...oppForm, location: e.target.value })}
                    placeholder="City / Location *"
                    className="px-3.5 py-2.5 rounded-xl text-sm glass-input"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
                  <select
                    value={oppForm.category}
                    onChange={(e) => setOppForm({ ...oppForm, category: e.target.value })}
                    className="px-3.5 py-2.5 rounded-xl text-sm glass-input"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <select
                    value={oppForm.workMode}
                    onChange={(e) => setOppForm({ ...oppForm, workMode: e.target.value })}
                    className="px-3.5 py-2.5 rounded-xl text-sm glass-input"
                  >
                    <option value="Hybrid">Hybrid</option>
                    <option value="Remote">Remote</option>
                    <option value="Onsite">Onsite</option>
                  </select>
                  <input
                    type="text"
                    value={oppForm.stipend}
                    onChange={(e) => setOppForm({ ...oppForm, stipend: e.target.value })}
                    placeholder="Stipend"
                    className="px-3.5 py-2.5 rounded-xl text-sm glass-input"
                  />
                  <input
                    required
                    type="date"
                    value={oppForm.deadline}
                    onChange={(e) => setOppForm({ ...oppForm, deadline: e.target.value })}
                    className="px-3.5 py-2.5 rounded-xl text-sm glass-input font-mono-num"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <input
                    type="url"
                    value={oppForm.applyUrl}
                    onChange={(e) => setOppForm({ ...oppForm, applyUrl: e.target.value })}
                    placeholder="https://company.com/careers"
                    className="px-3.5 py-2.5 rounded-xl text-sm glass-input"
                  />
                  <input
                    type="text"
                    value={oppForm.tagsText}
                    onChange={(e) => setOppForm({ ...oppForm, tagsText: e.target.value })}
                    placeholder="Tags (comma separated)"
                    className="px-3.5 py-2.5 rounded-xl text-sm glass-input"
                  />
                </div>
                <textarea
                  required
                  minLength={10}
                  rows={2}
                  value={oppForm.description}
                  onChange={(e) => setOppForm({ ...oppForm, description: e.target.value })}
                  placeholder="Brief description of the internship role (min 10 chars)..."
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm glass-input resize-none"
                />
                <div className="flex items-center justify-between">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={oppForm.featured}
                      onChange={(e) => setOppForm({ ...oppForm, featured: e.target.checked })}
                      className="accent-emerald-400"
                    />
                    Highlight as Featured on Public Board
                  </label>
                  <button
                    type="submit"
                    disabled={publishing}
                    className="px-5 py-2 rounded-xl text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle size={16} weight="bold" />
                    {publishing ? 'Publishing...' : 'Publish Listing'}
                  </button>
                </div>
              </form>
            </GlassPanel>
          )}

          {/* Row 1: 4 Cohort KPI Ring Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiRingCard
              label="Registered Students"
              value={summary.studentCount}
              percent={Math.min(100, summary.totalUsers * 20)}
              sublabel={`${summary.adminCount} admin account(s)`}
              icon={UsersThree}
              accentColor="#2dd4bf"
            />
            <KpiRingCard
              label="Cohort Applications"
              value={summary.totalApplications}
              percent={summary.interviewConversion}
              sublabel={`${summary.totalInterviews} interviews logged`}
              icon={Briefcase}
              accentColor="#209e91"
            />
            <KpiRingCard
              label="Placement Offer Rate"
              value={`${summary.placementRate}%`}
              percent={summary.placementRate}
              sublabel={`${summary.interviewConversion}% interview conversion`}
              icon={TrendUp}
              accentColor="#34d399"
            />
            <KpiRingCard
              label="Public Postings"
              value={summary.activeOpportunities}
              percent={Math.min(100, summary.activeOpportunities * 15)}
              sublabel="Live on Public Board"
              icon={Megaphone}
              accentColor="#38bdf8"
            />
          </div>

          {/* Row 2: Cohort Status Donut + Top Companies Bar Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7">
              <StatusDonutPanel
                title="Cohort Pipeline Health"
                subtitle="Aggregated across all enrolled students"
                total={summary.totalApplications}
                counts={summary.statusCounts}
              />
            </div>
            <div className="lg:col-span-5">
              <TopCompaniesBarChart companies={summary.topCompanies} />
            </div>
          </div>

          {/* Row 3: Public Opportunities Management + User Role Directory */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <GlassPanel className="lg:col-span-7 p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-slate-200">
                    Public Board Opportunities ({overview.opportunities.length})
                  </h3>
                  <p className="text-xs text-slate-400">Managed exclusively by Admin role</p>
                </div>
                <Link to="/" className="text-xs font-medium text-teal-300 hover:text-teal-200">
                  View Public Board
                </Link>
              </div>
              <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                {overview.opportunities.map((opp) => (
                  <div
                    key={opp.id}
                    className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.07] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">
                        {opp.company} — {opp.position}
                      </p>
                      <p className="text-xs text-slate-400 font-mono-num">
                        {opp.location} · {opp.workMode} · Due {opp.deadline}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteOpportunity(opp)}
                      aria-label={`Delete ${opp.company} opportunity`}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/15 transition cursor-pointer shrink-0"
                    >
                      <Trash size={15} />
                    </button>
                  </div>
                ))}
              </div>
            </GlassPanel>

            <GlassPanel className="lg:col-span-5 p-5 sm:p-6 space-y-4">
              <div>
                <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-slate-200">
                  Accounts &amp; Roles ({overview.users.length})
                </h3>
                <p className="text-xs text-slate-400">Promote or demote account permissions</p>
              </div>
              <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                {overview.users.map((u) => {
                  const isSelf = u.id === user?.id;
                  return (
                    <div
                      key={u.id}
                      className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.07] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">{u.displayName}</p>
                        <p className="text-xs text-slate-400 truncate">
                          @{u.username} · {u.email}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isSelf}
                        onClick={() => handleRoleToggle(u)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-mono-num font-semibold border transition shrink-0 ${
                          u.role === 'admin'
                            ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35'
                            : 'bg-teal-500/12 text-teal-200 border-teal-400/25 hover:bg-teal-500/25'
                        } ${isSelf ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
                      >
                        {u.role}
                      </button>
                    </div>
                  );
                })}
              </div>
            </GlassPanel>
          </div>

          {/* Row 4: Recent Cohort Applications */}
          <GlassPanel className="p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-slate-200">
                Recent Cohort Activity
              </h3>
              <p className="text-xs text-slate-400">Latest student applications across the department</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="py-2.5 pr-3">Student</th>
                    <th className="py-2.5 px-3">Company</th>
                    <th className="py-2.5 px-3">Position</th>
                    <th className="py-2.5 px-3">Applied</th>
                    <th className="py-2.5 pl-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {overview.recentApplications.map((app) => (
                    <tr key={app.id} className="hover:bg-white/[0.03]">
                      <td className="py-3 pr-3 text-xs font-medium text-teal-200 whitespace-nowrap">
                        {app.owner?.displayName || 'Student'}
                      </td>
                      <td className="py-3 px-3 font-semibold text-white whitespace-nowrap">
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
      )}

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </AppShell>
  );
}
