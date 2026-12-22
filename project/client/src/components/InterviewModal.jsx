import { useState } from 'react';
import { X, Plus, Trash, CalendarCheck } from '@phosphor-icons/react';
import { GlassPanel, StatusBadge } from './GlassUI';

const MODES = ['Video', 'Onsite', 'Phone', 'Take-Home'];
const OUTCOMES = ['Scheduled', 'Passed', 'Pending', 'Failed'];

export function InterviewModal({
  application,
  onClose,
  onAddInterview,
  onUpdateOutcome,
  onDeleteInterview,
}) {
  const [round, setRound] = useState('');
  const [scheduledAt, setScheduledAt] = useState('2026-12-28T10:00');
  const [mode, setMode] = useState('Video');
  const [interviewer, setInterviewer] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (!application) return null;

  const handleAdd = async (e) => {
    e.preventDefault();
    if (round.trim().length < 2) {
      setError('Round title must be at least 2 characters.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      await onAddInterview(application.id, {
        round: round.trim(),
        scheduledAt: new Date(scheduledAt).toISOString(),
        mode,
        interviewer: interviewer.trim(),
        outcome: 'Scheduled',
        notes: notes.trim(),
      });
      setRound('');
      setInterviewer('');
      setNotes('');
    } catch (err) {
      setError(err?.message || 'Failed to schedule interview.');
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
              <CalendarCheck size={20} className="text-teal-300" weight="duotone" />
              Interview Rounds — {application.company}
            </h2>
            <p className="text-xs text-slate-400">{application.position}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close interview manager"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5 space-y-6">
          {/* Existing rounds */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Logged Rounds ({application.interviews?.length || 0})
            </h3>
            {(!application.interviews || application.interviews.length === 0) ? (
              <p className="text-sm text-slate-400 p-4 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                No interview rounds scheduled yet. Add your first round below to automatically advance this application to Interview status.
              </p>
            ) : (
              application.interviews.map((iv) => (
                <div
                  key={iv.id}
                  className="p-4 rounded-xl bg-white/[0.04] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm text-white">{iv.round}</span>
                      <StatusBadge status={iv.outcome} />
                      <span className="text-[11px] font-mono-num text-slate-400 px-2 py-0.5 rounded bg-white/[0.05]">
                        {iv.mode}
                      </span>
                    </div>
                    <p className="text-xs font-mono-num text-teal-300/90">
                      {new Date(iv.scheduledAt).toLocaleString()}
                      {iv.interviewer ? ` · ${iv.interviewer}` : ''}
                    </p>
                    {iv.notes && <p className="text-xs text-slate-400">{iv.notes}</p>}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      aria-label={`Outcome for ${iv.round}`}
                      value={iv.outcome}
                      onChange={(e) => onUpdateOutcome(application.id, iv.id, e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg text-xs glass-input"
                    >
                      {OUTCOMES.map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => onDeleteInterview(application.id, iv.id)}
                      aria-label={`Remove ${iv.round}`}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/15 transition cursor-pointer"
                    >
                      <Trash size={15} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Add new round */}
          <form onSubmit={handleAdd} className="pt-4 border-t border-white/[0.08] space-y-3.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-teal-300">
              Schedule New Round
            </h3>
            {error && (
              <p className="text-xs text-rose-300 bg-rose-500/15 border border-rose-400/30 rounded-lg px-3 py-2">
                {error}
              </p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={round}
                onChange={(e) => setRound(e.target.value)}
                placeholder="Round title (e.g. Technical Screen)"
                className="px-3.5 py-2.5 rounded-xl text-sm glass-input"
              />
              <input
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl text-sm glass-input font-mono-num"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl text-sm glass-input"
              >
                {MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={interviewer}
                onChange={(e) => setInterviewer(e.target.value)}
                placeholder="Interviewer (optional)"
                className="px-3.5 py-2.5 rounded-xl text-sm glass-input"
              />
            </div>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Prep topics or meeting notes (optional)"
              className="w-full px-3.5 py-2.5 rounded-xl text-sm glass-input"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 disabled:opacity-50 inline-flex items-center gap-1.5 transition cursor-pointer active:scale-[0.98]"
              >
                <Plus size={16} weight="bold" />
                {saving ? 'Scheduling...' : 'Add Interview Round'}
              </button>
            </div>
          </form>
        </div>
      </GlassPanel>
    </div>
  );
}
