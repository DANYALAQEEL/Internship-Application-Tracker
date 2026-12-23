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
  Kanban,
  Table,
  CheckSquareOffset,
  ClockCounterClockwise,
  BellRinging,
  LockKey,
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
import { ChecklistModal } from '../components/ChecklistModal';
import { StageHistoryModal } from '../components/StageHistoryModal';
import { ReminderModal } from '../components/ReminderModal';
import { KanbanBoard } from '../components/KanbanBoard';
import { DeleteConfirmModal } from '../components/DeleteConfirmModal';

const STATUSES = [
  'Wishlist',
  'Applied',
  'Online Assessment',
  'Under Review',
  'Interview',
  'Offered',
  'Rejected',
];

export function ApplicationsPage() {
  const [applications, setApplications] = useState([]);
  const [totalAll, setTotalAll] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [viewMode, setViewMode] = useState('table'); // 'table' | 'kanban'
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sort, setSort] = useState('newest');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingApp, setEditingApp] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [interviewApp, setInterviewApp] = useState(null);
  const [checklistApp, setChecklistApp] = useState(null);
  const [historyApp, setHistoryApp] = useState(null);
  const [reminderApp, setReminderApp] = useState(null);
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
    const timer = setTimeout(() => loadApplications(controller.signal), 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [loadApplications]);

  const syncUpdatedApplication = (updated) => {
    setApplications((list) => list.map((a) => (a.id === updated.id ? updated : a)));
  };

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

  const handleStageTransition = async (app, nextStage) => {
    if (app.status === nextStage) return;
    const prev = applications;
    setApplications((list) =>
      list.map((item) => (item.id === app.id ? { ...item, status: nextStage } : item))
    );
    try {
      const res = await apiFetch(`/api/applications/${app.id}/stage`, {
        method: 'PATCH',
        body: { toStage: nextStage, note: `Moved via ${viewMode} view.` },
      });
      syncUpdatedApplication(res.application);
      setToast({ type: 'success', message: `${app.company} moved to ${nextStage}.` });
      if (statusFilter !== 'All') {
        await loadApplications();
      }
    } catch (err) {
      setApplications(prev);
      setToast({ type: 'error', message: err.message || 'Could not update stage.' });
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

  // Interviews handlers
  const handleAddInterview = async (appId, payload) => {
    const res = await apiFetch(`/api/applications/${appId}/interviews`, {
      method: 'POST',
      body: payload,
    });
    setInterviewApp(res.application);
    syncUpdatedApplication(res.application);
    setToast({ type: 'success', message: 'Interview round scheduled.' });
    if (statusFilter !== 'All') {
      await loadApplications();
    }
  };

  const handleUpdateInterviewOutcome = async (appId, interviewId, outcome) => {
    const res = await apiFetch(`/api/applications/${appId}/interviews/${interviewId}`, {
      method: 'PATCH',
      body: { outcome },
    });
    setInterviewApp(res.application);
    syncUpdatedApplication(res.application);
    setToast({ type: 'success', message: `Round marked as ${outcome}.` });
  };

  const handleDeleteInterview = async (appId, interviewId) => {
    const res = await apiFetch(`/api/applications/${appId}/interviews/${interviewId}`, {
      method: 'DELETE',
    });
    setInterviewApp(res.application);
    syncUpdatedApplication(res.application);
    setToast({ type: 'info', message: 'Interview round removed.' });
  };

  // Checklist handlers (Murshad Module 2)
  const handleAddChecklistItem = async (appId, payload) => {
    const res = await apiFetch(`/api/checklists/${appId}/items`, {
      method: 'POST',
      body: payload,
    });
    setChecklistApp(res.application);
    syncUpdatedApplication(res.application);
    setToast({ type: 'success', message: 'Checklist item added.' });
  };

  const handleToggleChecklistItem = async (appId, itemId, completed) => {
    const res = await apiFetch(`/api/checklists/${appId}/items/${itemId}`, {
      method: 'PATCH',
      body: { completed },
    });
    setChecklistApp(res.application);
    syncUpdatedApplication(res.application);
  };

  const handleDeleteChecklistItem = async (appId, itemId) => {
    const res = await apiFetch(`/api/checklists/${appId}/items/${itemId}`, {
      method: 'DELETE',
    });
    setChecklistApp(res.application);
    syncUpdatedApplication(res.application);
  };

  const handleLoadChecklistTemplate = async (appId) => {
    const res = await apiFetch(`/api/checklists/${appId}/template`, {
      method: 'POST',
    });
    setChecklistApp(res.application);
    syncUpdatedApplication(res.application);
    setToast({ type: 'success', message: 'Loaded 5-item readiness checklist.' });
  };

  // Reminders handlers (Manahil Module 3)
  const handleAddReminder = async (appId, payload) => {
    const res = await apiFetch(`/api/reminders/${appId}`, {
      method: 'POST',
      body: payload,
    });
    setReminderApp(res.application);
    syncUpdatedApplication(res.application);
    setToast({ type: 'success', message: 'Deadline reminder scheduled.' });
  };

  const handleToggleReminder = async (appId, remId, completed) => {
    const res = await apiFetch(`/api/reminders/${appId}/${remId}`, {
      method: 'PATCH',
      body: { completed },
    });
    setReminderApp(res.application);
    syncUpdatedApplication(res.application);
  };

  const handleSnoozeReminder = async (appId, remId, days = 2) => {
    const res = await apiFetch(`/api/reminders/${appId}/${remId}/snooze`, {
      method: 'POST',
      body: { days },
    });
    setReminderApp(res.application);
    syncUpdatedApplication(res.application);
    setToast({ type: 'info', message: `Reminder snoozed +${days}d.` });
  };

  const handleDeleteReminder = async (appId, remId) => {
    const res = await apiFetch(`/api/reminders/${appId}/${remId}`, {
      method: 'DELETE',
    });
    setReminderApp(res.application);
    syncUpdatedApplication(res.application);
  };

  const hasFilters = Boolean(search.trim()) || statusFilter !== 'All';

  return (
    <AppShell
      title="Pipeline & Kanban"
      subtitle={`${applications.length} of ${totalAll} records`}
      actions={
        <div className="flex items-center gap-2">
          {/* Table vs Kanban View Switcher */}
          <div className="inline-flex p-1 rounded-xl bg-white/[0.05] border border-white/[0.08]">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-teal-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Table size={14} weight="bold" />
              <span className="hidden sm:inline">Table</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                viewMode === 'kanban'
                  ? 'bg-teal-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Kanban size={14} weight="bold" />
              <span className="hidden sm:inline">Kanban</span>
            </button>
          </div>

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
              placeholder="Search company, position, city, or resume tag..."
              className="w-full pl-9 pr-3.5 py-2 rounded-xl text-sm glass-input"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by stage"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3.5 py-2 rounded-xl text-sm glass-input"
            >
              <option value="All">All Stages</option>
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
                ? 'Try clearing your search or selecting All Stages.'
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
        ) : viewMode === 'kanban' ? (
          <KanbanBoard
            applications={applications}
            onMoveStage={handleStageTransition}
            onOpenChecklist={setChecklistApp}
            onOpenHistory={setHistoryApp}
            onOpenInterviews={setInterviewApp}
            onOpenReminders={setReminderApp}
            onEdit={(app) => {
              setEditingApp(app);
              setModalOpen(true);
            }}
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
                      <th className="py-3.5 px-3">Stage</th>
                      <th className="py-3.5 px-3">Docs Ready</th>
                      <th className="py-3.5 px-3">Workflows</th>
                      <th className="py-3.5 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] text-sm">
                    {applications.map((app) => {
                      const pct = app.checklistSummary?.percent ?? 0;
                      const pendingRem = (app.reminders || []).filter((r) => !r.completed).length;
                      return (
                        <tr key={app.id} className="hover:bg-white/[0.03] transition">
                          <td className="py-3.5 px-5 min-w-[230px]">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-white">{app.company}</span>
                              {app.privateNotes && (
                                <span
                                  title="Contains owner-only private vault notes"
                                  className="text-teal-300"
                                >
                                  <LockKey size={13} weight="fill" />
                                </span>
                              )}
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
                            <p className="text-xs text-slate-300 mt-0.5">{app.position}</p>
                            <p className="text-[11px] font-mono-num text-slate-400 mt-0.5">
                              {app.location} · {app.applicationDate}
                              {app.resumeVersion ? ` · ${app.resumeVersion}` : ''}
                            </p>
                          </td>

                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <select
                              aria-label={`Stage for ${app.company}`}
                              value={app.status}
                              onChange={(e) => handleStageTransition(app, e.target.value)}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-medium glass-input"
                            >
                              {STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </td>

                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setChecklistApp(app)}
                              className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-mono-num bg-teal-500/12 hover:bg-teal-500/22 text-teal-200 border border-teal-400/25 transition cursor-pointer"
                            >
                              <CheckSquareOffset size={14} />
                              <span>{pct}%</span>
                            </button>
                          </td>

                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setReminderApp(app)}
                                title="Deadlines & Reminders"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-mono-num bg-amber-500/12 hover:bg-amber-500/22 text-amber-200 border border-amber-400/25 transition cursor-pointer"
                              >
                                <BellRinging size={14} />
                                <span>{pendingRem}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setInterviewApp(app)}
                                title="Interview Rounds"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-mono-num bg-sky-500/12 hover:bg-sky-500/22 text-sky-200 border border-sky-400/25 transition cursor-pointer"
                              >
                                <CalendarCheck size={14} />
                                <span>{app.interviews?.length || 0}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setHistoryApp(app)}
                                title="Stage Transition Audit History"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-mono-num bg-white/[0.05] hover:bg-white/[0.12] text-slate-200 border border-white/[0.08] transition cursor-pointer"
                              >
                                <ClockCounterClockwise size={14} />
                                <span>{app.stageHistory?.length || 1}</span>
                              </button>
                            </div>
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
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </GlassPanel>

            {/* Mobile Stacked Frosted Cards (< 768px) */}
            <div className="md:hidden space-y-3.5">
              {applications.map((app) => {
                const pct = app.checklistSummary?.percent ?? 0;
                const pendingRem = (app.reminders || []).filter((r) => !r.completed).length;
                return (
                  <GlassPanel key={app.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display font-bold text-white flex items-center gap-1.5">
                          <span>{app.company}</span>
                          {app.privateNotes && <LockKey size={13} className="text-teal-300" weight="fill" />}
                        </h3>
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
                        aria-label={`Stage for ${app.company}`}
                        value={app.status}
                        onChange={(e) => handleStageTransition(app, e.target.value)}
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
                          onClick={() => setChecklistApp(app)}
                          className="px-2 py-1.5 rounded-lg text-xs font-mono-num bg-teal-500/15 text-teal-200 border border-teal-400/25 inline-flex items-center gap-1"
                        >
                          <CheckSquareOffset size={13} />
                          {pct}%
                        </button>
                        <button
                          type="button"
                          onClick={() => setReminderApp(app)}
                          className="px-2 py-1.5 rounded-lg text-xs font-mono-num bg-amber-500/15 text-amber-200 border border-amber-400/25 inline-flex items-center gap-1"
                        >
                          <BellRinging size={13} />
                          {pendingRem}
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
                      </div>
                    </div>
                  </GlassPanel>
                );
              })}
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

      <ChecklistModal
        application={checklistApp}
        onClose={() => setChecklistApp(null)}
        onAddItem={handleAddChecklistItem}
        onToggleItem={handleToggleChecklistItem}
        onDeleteItem={handleDeleteChecklistItem}
        onLoadTemplate={handleLoadChecklistTemplate}
      />

      <StageHistoryModal application={historyApp} onClose={() => setHistoryApp(null)} />

      <ReminderModal
        application={reminderApp}
        onClose={() => setReminderApp(null)}
        onAddReminder={handleAddReminder}
        onToggleReminder={handleToggleReminder}
        onSnoozeReminder={handleSnoozeReminder}
        onDeleteReminder={handleDeleteReminder}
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
