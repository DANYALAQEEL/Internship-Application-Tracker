import { useEffect, useState } from 'react';
import { X, BellRinging, Plus, Trash, ClockClockwise } from '@phosphor-icons/react';
import { GlassPanel, StatusBadge } from './GlassUI';
import { toLocalDateTimeInput } from '../lib/dateUtils';

const CATEGORIES = ['Deadline', 'Assessment', 'Follow-up', 'Interview Prep', 'Offer Decision'];

export function ReminderModal({
  application,
  onClose,
  onAddReminder,
  onToggleReminder,
  onSnoozeReminder,
  onDeleteReminder,
}) {
  const [title, setTitle] = useState('');
  const [dueAt, setDueAt] = useState(() =>
    toLocalDateTimeInput(new Date(Date.now() + 48 * 3600 * 1000))
  );
  const [category, setCategory] = useState('Follow-up');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!application) return undefined;
    setDueAt(toLocalDateTimeInput(new Date(Date.now() + 48 * 3600 * 1000)));
    setError('');
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [application, onClose]);

  if (!application) return null;

  const reminders = application.reminders || [];

  const handleAdd = async (e) => {
    e.preventDefault();
    if (title.trim().length < 2) {
      setError('Reminder title must be at least 2 characters.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      await onAddReminder(application.id, {
        title: title.trim(),
        dueAt: new Date(dueAt).toISOString(),
        category,
      });
      setTitle('');
    } catch (err) {
      setError(err?.message || 'Could not schedule reminder.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <GlassPanel strong className="w-full max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <BellRinging size={20} className="text-amber-300" weight="duotone" />
              Deadlines &amp; Reminders — {application.company}
            </h2>
            <p className="text-xs text-slate-400">{application.position}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reminders modal"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5 space-y-5">
          {reminders.length === 0 ? (
            <p className="text-xs text-slate-400 p-4 rounded-xl bg-white/[0.03] border border-white/[0.06]">
              No reminders scheduled for this application yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {reminders.map((rem) => {
                const isOverdue = !rem.completed && new Date(rem.dueAt) < new Date();
                return (
                  <div
                    key={rem.id}
                    className="p-3.5 rounded-xl bg-white/[0.04] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <label className="flex items-start gap-3 cursor-pointer min-w-0 flex-1">
                      <input
                        type="checkbox"
                        checked={Boolean(rem.completed)}
                        onChange={(e) => onToggleReminder(application.id, rem.id, e.target.checked)}
                        className="mt-0.5 w-4 h-4 accent-teal-400 shrink-0 cursor-pointer"
                      />
                      <div className="min-w-0">
                        <span
                          className={`text-sm font-medium block ${
                            rem.completed ? 'line-through text-slate-400' : 'text-white'
                          }`}
                        >
                          {rem.title}
                        </span>
                        <div className="flex flex-wrap items-center gap-2 mt-1 text-xs">
                          <StatusBadge
                            status={rem.completed ? 'completed' : isOverdue ? 'overdue' : 'upcoming'}
                          />
                          <span className="font-mono-num text-slate-300">
                            {new Date(rem.dueAt).toLocaleString()}
                          </span>
                          <span className="text-[11px] text-slate-400">· {rem.category}</span>
                        </div>
                      </div>
                    </label>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {!rem.completed && (
                        <button
                          type="button"
                          onClick={() => onSnoozeReminder(application.id, rem.id, 2)}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-400/30 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <ClockClockwise size={13} />
                          +2d
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteReminder(application.id, rem.id)}
                        aria-label={`Delete ${rem.title}`}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                      >
                        <Trash size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <form onSubmit={handleAdd} className="pt-4 border-t border-white/[0.08] space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-300">
              Schedule New Deadline or Follow-Up
            </h3>
            {error && (
              <p className="text-xs text-rose-300 bg-rose-500/15 border border-rose-400/30 rounded-lg px-3 py-2">
                {error}
              </p>
            )}
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Complete HackerRank OA before cutoff"
              className="w-full px-3.5 py-2.5 rounded-xl text-sm glass-input"
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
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
                disabled={saving}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus size={16} weight="bold" />
                {saving ? 'Saving...' : 'Add Reminder'}
              </button>
            </div>
          </form>
        </div>
      </GlassPanel>
    </div>
  );
}
