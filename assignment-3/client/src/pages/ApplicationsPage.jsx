import { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  MagnifyingGlass,
  PencilSimple,
  Trash,
  CalendarCheck,
  Briefcase,
  ArrowSquareOut,
  ArrowsClockwise,
} from '@phosphor-icons/react';
import { apiFetch } from '../lib/api';
import { AppShell } from '../components/AppShell';
import {
  GlassPanel,
  StatusBadge,
  SkeletonBlock,
  EmptyState,
  ErrorBanner,
  ToastBanner,
} from '../components/GlassUI';
import { ApplicationModal } from '../components/ApplicationModal';
import { InterviewModal } from '../components/InterviewModal';
import { DeleteConfirmModal } from '../components/DeleteConfirmModal';

const STATUSES = ['Applied', 'Under Review', 'Interview', 'Offered', 'Rejected'];

export function ApplicationsPage() {
  const [applications, setApplications] = useState([]);
  const [totalAll, setTotalAll] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sort, setSort] = useState('newest');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingApp, setEditingApp] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [interviewApp, setInterviewApp] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState(null);

  const loadApplications = useCallback(
    async (signal) => {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set('q', search.trim());
        if (statusFilter !== 'All') params.set('status', statusFilter);
        params.set('sort', sort);

        const data = await apiFetch(`/api/applications?${params.toString()}`, { signal });
        setApplications(data.applications || []);
        setTotalAll(data.stats?.total ?? 0);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message || 'Failed to load applications.');
        }
      } finally {
        setLoading(false);
      }
    },
    [search, statusFilter, sort]
  );

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => loadApplications(controller.signal), 220);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [loadApplications]);

  const handleSave = async (payload) => {
    setSubmitting(true);
    try {
      if (editingApp) {
        await apiFetch(`/api/applications/${editingApp.id}`, {
          method: 'PUT',
          body: payload,
        });
        setToast({ type: 'success', message: `Updated ${payload.company}.` });
      } else {
        await apiFetch('/api/applications', {
          method: 'POST',
          body: payload,
        });
        setToast({ type: 'success', message: `Added ${payload.company}.` });
      }
      setModalOpen(false);
      setEditingApp(null);
      await loadApplications();
    } finally {
      setSubmitting(false);
    }
  };

  const handleInlineStatus = async (app, nextStatus) => {
    const prev = applications;
    setApplications((list) =>
      list.map((item) => (item.id === app.id ? { ...item, status: nextStatus } : item))
    );
    try {
      await apiFetch(`/api/applications/${app.id}`, {
        method: 'PATCH',
        body: { status: nextStatus },
      });
      setToast({ type: 'success', message: `${app.company} moved to ${nextStatus}.` });
    } catch (err) {
      setApplications(prev);
      setToast({ type: 'error', message: err.message || 'Could not update status.' });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/applications/${deleteTarget.id}`, { method: 'DELETE' });
      setToast({ type: 'info', message: `Removed ${deleteTarget.company}.` });
      setDeleteTarget(null);
      await loadApplications();
    } catch (err) {
      setToast({ type: 'error', message: err.message || 'Failed to delete application.' });
    } finally {
      setDeleting(false);
    }
  };

  const handleAddInterview = async (appId, payload) => {
    const res = await apiFetch(`/api/applications/${appId}/interviews`, {
      method: 'POST',
      body: payload,
    });
    setInterviewApp(res.application);
    setApplications((list) => list.map((a) => (a.id === appId ? res.application : a)));
    setToast({ type: 'success', message: 'Interview round scheduled.' });
  };

  const handleUpdateInterviewOutcome = async (appId, interviewId, outcome) => {
    const res = await apiFetch(`/api/applications/${appId}/interviews/${interviewId}`, {
      method: 'PATCH',
      body: { outcome },
    });
    setInterviewApp(res.application);
    setApplications((list) => list.map((a) => (a.id === appId ? res.application : a)));
    setToast({ type: 'success', message: `Round marked as ${outcome}.` });
  };

  const handleDeleteInterview = async (appId, interviewId) => {
    const res = await apiFetch(`/api/applications/${appId}/interviews/${interviewId}`, {
      method: 'DELETE',
    });
    setInterviewApp(res.application);
    setApplications((list) => list.map((a) => (a.id === appId ? res.application : a)));
    setToast({ type: 'info', message: 'Interview round removed.' });
  };

  const hasFilters = Boolean(search.trim()) || statusFilter !== 'All';

  return (
    <AppShell
      title="Applications"
      subtitle={`Showing ${applications.length} of ${totalAll} records in MongoDB`}
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadApplications()}
            aria-label="Refresh applications"
            className="p-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-slate-300 transition cursor-pointer"
          >
            <ArrowsClockwise size={17} />
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingApp(null);
              setModalOpen(true);
            }}
            className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 inline-flex items-center gap-1.5 transition cursor-pointer active:scale-[0.98]"
          >
            <Plus size={16} weight="bold" />
            <span className="hidden sm:inline">Add Application</span>
            <span className="sm:hidden">Add</span>
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Toolbar */}
        <GlassPanel className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <MagnifyingGlass
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search company, position, or city..."
              className="w-full pl-9 pr-3.5 py-2 rounded-xl text-sm glass-input"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3.5 py-2 rounded-xl text-sm glass-input"
            >
              <option value="All">All Statuses</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              aria-label="Sort applications"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="px-3.5 py-2 rounded-xl text-sm glass-input"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="company_asc">Company A-Z</option>
            </select>
          </div>
        </GlassPanel>

        {error && <ErrorBanner message={error} onRetry={() => loadApplications()} />}

        {loading ? (
          <GlassPanel className="p-5 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <SkeletonBlock key={i} className="h-12 w-full rounded-xl" />
            ))}
          </GlassPanel>
        ) : applications.length === 0 ? (
          <EmptyState
            icon={Briefcase}
            title={hasFilters ? 'No applications match your filters' : 'No applications tracked yet'}
            description={
              hasFilters
                ? 'Try clearing your search or selecting All Statuses.'
                : 'Add your first internship application or track one from the Public Board.'
            }
            action={
              hasFilters ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setStatusFilter('All');
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-teal-400 text-slate-950 cursor-pointer"
                >
                  Clear Filters
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-teal-400 text-slate-950 cursor-pointer"
                >
                  Add First Application
                </button>
              )
            }
          />
        ) : (
          <>
            {/* Desktop / Tablet Frosted Table */}
            <GlassPanel className="hidden md:block overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/[0.08] bg-white/[0.02] text-[11px] uppercase tracking-wider text-slate-400">
                      <th className="py-3.5 px-5">Company &amp; Role</th>
                      <th className="py-3.5 px-4">Location</th>
                      <th className="py-3.5 px-4">Applied</th>
                      <th className="py-3.5 px-4">Status (Inline)</th>
                      <th className="py-3.5 px-4">Rounds</th>
                      <th className="py-3.5 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] text-sm">
                    {applications.map((app) => (
                      <tr key={app.id} className="hover:bg-white/[0.03] transition">
                        <td className="py-3.5 px-5 min-w-[220px]">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-white">{app.company}</span>
                            {app.jobUrl && (
                              <a
                                href={app.jobUrl}
                                target="_blank"
                                rel="noreferrer"
                                aria-label={`Open ${app.company} posting`}
                                className="text-slate-400 hover:text-teal-300"
                              >
                                <ArrowSquareOut size={14} />
                              </a>
                            )}
                          </div>
                          <p className="text-xs text-slate-400 mt-0.5">{app.position}</p>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-300 whitespace-nowrap">
                          {app.location}
                          {app.stipend && (
                            <span className="block text-[11px] font-mono-num text-teal-300/90 mt-0.5">
                              {app.stipend}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-mono-num text-xs text-slate-300 whitespace-nowrap">
                          {app.applicationDate}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <select
                            aria-label={`Status for ${app.company}`}
                            value={app.status}
                            onChange={(e) => handleInlineStatus(app, e.target.value)}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-medium glass-input"
                          >
                            {STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setInterviewApp(app)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono-num bg-teal-500/12 hover:bg-teal-500/22 text-teal-200 border border-teal-400/25 transition cursor-pointer"
                          >
                            <CalendarCheck size={14} />
                            <span>{app.interviews?.length || 0}</span>
                          </button>
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingApp(app);
                                setModalOpen(true);
                              }}
                              className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.08] transition cursor-pointer"
                              aria-label={`Edit ${app.company}`}
                            >
                              <PencilSimple size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(app)}
                              className="p-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/15 transition cursor-pointer"
                              aria-label={`Delete ${app.company}`}
                            >
                              <Trash size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </GlassPanel>

            {/* Mobile Stacked Frosted Cards (< 768px) */}
            <div className="md:hidden space-y-3.5">
              {applications.map((app) => (
                <GlassPanel key={app.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display font-bold text-white">{app.company}</h3>
                      <p className="text-xs text-slate-300">{app.position}</p>
                    </div>
                    <StatusBadge status={app.status} />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                    <span>{app.location}</span>
                    <span className="font-mono-num">{app.applicationDate}</span>
                  </div>
                  <div className="pt-2.5 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
                    <select
                      aria-label={`Status for ${app.company}`}
                      value={app.status}
                      onChange={(e) => handleInlineStatus(app, e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg text-xs glass-input"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setInterviewApp(app)}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-mono-num bg-teal-500/15 text-teal-200 border border-teal-400/25 inline-flex items-center gap-1"
                      >
                        <CalendarCheck size={14} />
                        {app.interviews?.length || 0}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingApp(app);
                          setModalOpen(true);
                        }}
                        className="p-2 rounded-lg bg-white/[0.05] text-slate-200"
                        aria-label={`Edit ${app.company}`}
                      >
                        <PencilSimple size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(app)}
                        className="p-2 rounded-lg bg-rose-500/10 text-rose-300"
                        aria-label={`Delete ${app.company}`}
                      >
                        <Trash size={15} />
                      </button>
                    </div>
                  </div>
                </GlassPanel>
              ))}
            </div>
          </>
        )}
      </div>

      <ApplicationModal
        open={modalOpen}
        initialData={editingApp}
        onClose={() => {
          setModalOpen(false);
          setEditingApp(null);
        }}
        onSubmit={handleSave}
        submitting={submitting}
      />

      <InterviewModal
        application={interviewApp}
        onClose={() => setInterviewApp(null)}
        onAddInterview={handleAddInterview}
        onUpdateOutcome={handleUpdateInterviewOutcome}
        onDeleteInterview={handleDeleteInterview}
      />

      <DeleteConfirmModal
        target={deleteTarget}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        busy={deleting}
      />

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </AppShell>
  );
}
