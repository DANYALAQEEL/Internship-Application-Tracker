import {
  CheckSquareOffset,
  ClockCounterClockwise,
  CalendarCheck,
  BellRinging,
  PencilSimple,
  FilePdf,
} from '@phosphor-icons/react';
import { GlassPanel, StatusBadge } from './GlassUI';

export const KANBAN_STAGES = [
  { key: 'Wishlist', label: 'Wishlist', accent: 'border-slate-400/35' },
  { key: 'Applied', label: 'Applied', accent: 'border-sky-400/35' },
  { key: 'Online Assessment', label: 'Online Assessment', accent: 'border-cyan-400/35' },
  { key: 'Under Review', label: 'Under Review', accent: 'border-amber-400/35' },
  { key: 'Interview', label: 'Interview', accent: 'border-teal-400/40' },
  { key: 'Offered', label: 'Offered', accent: 'border-emerald-400/45' },
  { key: 'Rejected', label: 'Closed', accent: 'border-rose-400/35' },
];

export function KanbanBoard({
  applications = [],
  onMoveStage,
  onOpenChecklist,
  onOpenHistory,
  onOpenInterviews,
  onOpenReminders,
  onEdit,
}) {
  return (
    <div className="overflow-x-auto pb-3">
      <div className="grid grid-flow-col auto-cols-[270px] sm:auto-cols-[288px] gap-4 min-h-[460px]">
        {KANBAN_STAGES.map((stage) => {
          const items = applications.filter((a) => a.status === stage.key);
          return (
            <GlassPanel
              key={stage.key}
              className={`p-3.5 flex flex-col gap-3 border-t-2 ${stage.accent}`}
            >
              <div className="flex items-center justify-between px-1">
                <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-200">
                  {stage.label}
                </h3>
                <span className="text-xs font-mono-num px-2 py-0.5 rounded-full bg-white/[0.06] text-teal-200 border border-white/[0.08]">
                  {items.length}
                </span>
              </div>

              <div className="flex-1 space-y-2.5 overflow-y-auto max-h-[600px] pr-0.5">
                {items.length === 0 ? (
                  <div className="py-8 px-3 rounded-xl border border-dashed border-white/[0.07] text-center text-xs text-slate-500">
                    No cards in {stage.label}
                  </div>
                ) : (
                  items.map((app) => {
                    const pct = app.checklistSummary?.percent ?? 0;
                    const pendingRem = (app.reminders || []).filter((r) => !r.completed).length;
                    return (
                      <div
                        key={app.id}
                        className="p-3.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.07] border border-white/[0.09] space-y-2.5 transition"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-display text-sm font-bold text-white truncate">
                              {app.company}
                            </p>
                            <p className="text-xs text-slate-300 truncate">{app.position}</p>
                          </div>
                          <StatusBadge status={app.priority || 'Medium'} />
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span className="truncate">{app.location}</span>
                          <span className="font-mono-num shrink-0">{app.applicationDate}</span>
                        </div>

                        {app.resumeVersion && (
                          <div className="inline-flex items-center gap-1 text-[11px] font-mono-num text-teal-200/90 bg-teal-500/10 border border-teal-400/20 px-2 py-0.5 rounded-md max-w-full truncate">
                            <FilePdf size={12} className="shrink-0" />
                            <span className="truncate">{app.resumeVersion}</span>
                          </div>
                        )}

                        {/* Readiness Progress Bar */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-400">Docs Ready</span>
                            <span className="font-mono-num text-slate-200">{pct}%</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-teal-400 transition-all duration-300"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        {/* Quick Stage Transition */}
                        <select
                          aria-label={`Move ${app.company} stage`}
                          value={app.status}
                          onChange={(e) => onMoveStage(app, e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg text-xs glass-input"
                        >
                          {KANBAN_STAGES.map((s) => (
                            <option key={s.key} value={s.key}>
                              Stage: {s.label}
                            </option>
                          ))}
                        </select>

                        {/* Action Icon Strip */}
                        <div className="pt-2 border-t border-white/[0.07] flex items-center justify-between gap-1">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onOpenChecklist(app)}
                              title="Document Checklist"
                              className="px-2 py-1 rounded-lg text-[11px] font-mono-num bg-white/[0.05] hover:bg-teal-500/20 text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <CheckSquareOffset size={13} className="text-teal-300" />
                              {app.checklistSummary?.completed || 0}/{app.checklistSummary?.total || 0}
                            </button>

                            <button
                              type="button"
                              onClick={() => onOpenReminders(app)}
                              title="Deadlines & Reminders"
                              className="px-2 py-1 rounded-lg text-[11px] font-mono-num bg-white/[0.05] hover:bg-amber-500/20 text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <BellRinging size={13} className="text-amber-300" />
                              {pendingRem}
                            </button>

                            <button
                              type="button"
                              onClick={() => onOpenInterviews(app)}
                              title="Interview Rounds"
                              className="px-2 py-1 rounded-lg text-[11px] font-mono-num bg-white/[0.05] hover:bg-sky-500/20 text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <CalendarCheck size={13} className="text-sky-300" />
                              {app.interviews?.length || 0}
                            </button>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onOpenHistory(app)}
                              title="Stage Transition History"
                              aria-label={`Stage history for ${app.company}`}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-teal-300 hover:bg-white/[0.07] cursor-pointer"
                            >
                              <ClockCounterClockwise size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onEdit(app)}
                              title="Edit Application"
                              aria-label={`Edit ${app.company}`}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.07] cursor-pointer"
                            >
                              <PencilSimple size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </GlassPanel>
          );
        })}
      </div>
    </div>
  );
}
