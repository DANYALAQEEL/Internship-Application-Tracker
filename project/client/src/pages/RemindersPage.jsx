import { useCallback, useEffect, useState } from 'react';
import {
  BellRinging,
  CheckCircle,
  ClockClockwise,
  Trash,
  Plus,
  WarningCircle,
  Clock,
} from '@phosphor-icons/react';
import { apiFetch } from '../lib/api';
import { toLocalDateTimeInput } from '../lib/dateUtils';
import { AppShell } from '../components/AppShell';
import {
  GlassPanel,
  StatusBadge,
  SkeletonBlock,
  EmptyState,
  ErrorBanner,
  ToastBanner,
} from '../components/GlassUI';

const FILTERS = [
  { key: 'all', label: 'All Reminders' },
  { key: 'urgent', label: 'Urgent (Overdue & 72h)' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'pending', label: 'Pending' },
  { key: 'completed', label: 'Completed' },
];

const CATEGORIES = ['Deadline', 'Assessment', 'Follow-up', 'Interview Prep', 'Offer Decision'];

export function RemindersPage() {
  const [reminders, setReminders] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    overdue: 0,
    dueToday: 0,
    dueSoon: 0,
    completed: 0,
    urgentCount: 0,
  });
  const [applications, setApplications] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  const [showAdd, setShowAdd] = useState(false);
  const [selectedAppId, setSelectedAppId] = useState('');
  const [title, setTitle] = useState('');
  const [dueAt, setDueAt] = useState(() =>
    toLocalDateTimeInput(new Date(Date.now() + 48 * 3600 * 1000))
  );
  const [category, setCategory] = useState('Deadline');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [remData, appData] = await Promise.all([
        apiFetch(`/api/reminders?filter=${filter}`),
        apiFetch('/api/applications?sort=newest'),
      ]);
      setReminders(remData.reminders || []);
      setSummary(remData.summary || {});
      const apps = appData.applications || [];
      setApplications(apps);
      if (!selectedAppId && apps.length > 0) {
        setSelectedAppId(apps[0].id);
      }
    } catch (err) {
      setError(err.message || 'Could not load reminders.');
    } finally {
      setLoading(false);
    }
  }, [filter, selectedAppId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggle = async (rem) => {
    try {
      await apiFetch(`/api/reminders/${rem.applicationId}/${rem.id}`, {
        method: 'PATCH',
        body: { completed: !rem.completed },
      });
      setToast({
        type: 'success',
        message: rem.completed ? 'Reopened reminder.' : `Completed "${rem.title}".`,
      });
      await loadData();
    } catch (err) {
      setToast({ type: 'error', message: err.message || 'Update failed.' });
    }
  };

  const handleSnooze = async (rem, days = 2) => {
    try {
      await apiFetch(`/api/reminders/${rem.applicationId}/${rem.id}/snooze`, {
        method: 'POST',
        body: { days },
      });
      setToast({ type: 'info', message: `Snoozed "${rem.title}" by ${days} days.` });
      await loadData();
    } catch (err) {
      setToast({ type: 'error', message: err.message || 'Snooze failed.' });
    }
  };

  const handleDelete = async (rem) => {
    try {
      await apiFetch(`/api/reminders/${rem.applicationId}/${rem.id}`, {
        method: 'DELETE',
      });
      setToast({ type: 'info', message: 'Reminder removed.' });
      await loadData();
    } catch (err) {
      setToast({ type: 'error', message: err.message || 'Delete failed.' });
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!selectedAppId || title.trim().length < 2) return;
    setSaving(true);
    try {
      await apiFetch(`/api/reminders/${selectedAppId}`, {
        method: 'POST',
        body: {
          title: title.trim(),
          dueAt: new Date(dueAt).toISOString(),
          category,
        },
      });
      setTitle('');
      setShowAdd(false);
      setToast({ type: 'success', message: 'Deadline reminder scheduled.' });
      await loadData();
    } catch (err) {
      setToast({ type: 'error', message: err.message || 'Could not create reminder.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title="Deadlines & Reminders"
      actions={
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 inline-flex items-center gap-1.5 transition cursor-pointer active:scale-[0.98]"
        >
          <Plus size={16} weight="bold" />
          <span>{showAdd ? 'Close' : 'Schedule Reminder'}</span>
        </button>
      }
    >
      <div className="space-y-5">
        {error && <ErrorBanner message={error} onRetry={loadData} />}

        {/* Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <GlassPanel className="p-4">
            <p className="text-[11px] uppercase tracking-wider text-rose-300 font-semibold">
              Overdue
            </p>
            <p className="text-2xl font-display font-bold font-mono-num text-white mt-1">
              {summary.overdue || 0}
            </p>
          </GlassPanel>
          <GlassPanel className="p-4">
            <p className="text-[11px] uppercase tracking-wider text-amber-300 font-semibold">
              Due Within 72h
            </p>
            <p className="text-2xl font-display font-bold font-mono-num text-white mt-1">
              {(summary.dueToday || 0) + (summary.dueSoon || 0)}
            </p>
          </GlassPanel>
          <GlassPanel className="p-4">
            <p className="text-[11px] uppercase tracking-wider text-sky-300 font-semibold">
              Total Active
            </p>
            <p className="text-2xl font-display font-bold font-mono-num text-white mt-1">
              {(summary.total || 0) - (summary.completed || 0)}
            </p>
          </GlassPanel>
          <GlassPanel className="p-4">
            <p className="text-[11px] uppercase tracking-wider text-emerald-300 font-semibold">
              Completed
            </p>
            <p className="text-2xl font-display font-bold font-mono-num text-white mt-1">
              {summary.completed || 0}
            </p>
          </GlassPanel>
        </div>

        {/* Add Reminder Form */}
        {showAdd && (
          <GlassPanel strong className="p-5 border-teal-400/30">
            <form onSubmit={handleCreate} className="space-y-3.5">
              <h2 className="font-display text-sm font-bold uppercase tracking-wider text-teal-200">
                New Application Deadline / Reminder
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={selectedAppId}
                  onChange={(e) => setSelectedAppId(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl text-sm glass-input"
                >
                  {applications.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.company} — {a.position}
                    </option>
                  ))}
                </select>
                <input
                  required
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Action title (e.g. Submit Codility OA)"
                  className="px-3.5 py-2.5 rounded-xl text-sm glass-input"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  required
                  type="datetime-local"
                  value={dueAt}
                  onChange={(e) => setDueAt(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl text-sm glass-input font-mono-num"
                />
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl text-sm glass-input"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={saving || applications.length === 0}
                  className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Scheduling...' : 'Save Reminder'}
                </button>
              </div>
            </form>
          </GlassPanel>
        )}

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                filter === f.key
                  ? 'bg-teal-400 text-slate-950 font-semibold'
                  : 'bg-white/[0.05] text-slate-300 border border-white/[0.08] hover:bg-white/[0.1]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Reminders List */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <GlassPanel key={i} className="p-5">
                <SkeletonBlock className="h-14 w-full" />
              </GlassPanel>
            ))}
          </div>
        ) : reminders.length === 0 ? (
          <EmptyState
            icon={BellRinging}
            title="No reminders in this view"
            description="Schedule an OA cutoff, follow-up date, or offer decision deadline above."
          />
        ) : (
          <div className="space-y-3">
            {reminders.map((rem) => (
              <GlassPanel
                key={rem.id}
                className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={rem.urgency} />
                    <span className="text-xs font-mono-num px-2 py-0.5 rounded bg-white/[0.06] text-slate-300">
                      {rem.category}
                    </span>
                    <span className="text-xs font-semibold text-teal-300">
                      {rem.company} · {rem.position}
                    </span>
                  </div>
                  <h3
                    className={`font-display text-base font-bold ${
                      rem.completed ? 'line-through text-slate-400' : 'text-white'
                    }`}
                  >
                    {rem.title}
                  </h3>
                  <p className="text-xs font-mono-num text-slate-400 inline-flex items-center gap-1.5">
                    {rem.urgency === 'overdue' ? (
                      <WarningCircle size={14} className="text-rose-400" weight="fill" />
                    ) : (
                      <Clock size={14} className="text-teal-300" />
                    )}
                    Due {new Date(rem.dueAt).toLocaleString()}
                    {rem.snoozedCount > 0 ? ` · Snoozed ${rem.snoozedCount}x` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggle(rem)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                      rem.completed
                        ? 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.12]'
                        : 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                    }`}
                  >
                    <CheckCircle size={15} weight="bold" />
                    {rem.completed ? 'Reopen' : 'Mark Done'}
                  </button>

                  {!rem.completed && (
                    <button
                      type="button"
                      onClick={() => handleSnooze(rem, 2)}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-400/30 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ClockClockwise size={14} />
                      Snooze +2d
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDelete(rem)}
                    aria-label={`Delete ${rem.title}`}
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-300 hover:bg-rose-500/15 transition cursor-pointer"
                  >
                    <Trash size={16} />
                  </button>
                </div>
              </GlassPanel>
            ))}
          </div>
        )}
      </div>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </AppShell>
  );
}
