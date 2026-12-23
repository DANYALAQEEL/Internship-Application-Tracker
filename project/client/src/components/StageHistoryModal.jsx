import { useEffect, useState } from 'react';
import { X, ClockCounterClockwise, ArrowRight } from '@phosphor-icons/react';
import { apiFetch } from '../lib/api';
import { GlassPanel, StatusBadge, SkeletonBlock } from './GlassUI';

export function StageHistoryModal({ application, onClose }) {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!application) return undefined;
    let active = true;
    setLoading(true);
    apiFetch(`/api/applications/${application.id}/history`)
      .then((data) => {
        if (active) setHistory(data.history || []);
      })
      .catch(() => {
        if (active) setHistory(application.stageHistory || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      active = false;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [application, onClose]);

  if (!application) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <GlassPanel strong className="w-full max-w-xl max-h-[85dvh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <ClockCounterClockwise size={20} className="text-teal-300" weight="duotone" />
              Stage Audit Trail — {application.company}
            </h2>
            <p className="text-xs text-slate-400">{application.position}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close stage history"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5 space-y-3.5">
          {loading ? (
            <div className="space-y-2.5">
              <SkeletonBlock className="h-14 w-full" />
              <SkeletonBlock className="h-14 w-full" />
            </div>
          ) : history.length === 0 ? (
            <p className="text-sm text-slate-400">No stage transitions logged yet.</p>
          ) : (
            history.map((entry, idx) => (
              <div
                key={entry.id || idx}
                className="p-4 rounded-xl bg-white/[0.04] border border-white/[0.08] space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {entry.fromStage ? (
                      <>
                        <StatusBadge status={entry.fromStage} />
                        <ArrowRight size={13} className="text-slate-400" />
                        <StatusBadge status={entry.toStage} />
                      </>
                    ) : (
                      <StatusBadge status={entry.toStage} />
                    )}
                  </div>
                  <span className="text-[11px] font-mono-num text-teal-300">
                    {entry.daysInStage >= 1
                      ? `${entry.daysInStage}d in stage`
                      : `${entry.hoursInStage ?? 0}h in stage`}
                  </span>
                </div>
                <p className="text-xs font-mono-num text-slate-400">
                  {new Date(entry.changedAt).toLocaleString()}
                </p>
                {entry.note && <p className="text-xs text-slate-300">{entry.note}</p>}
              </div>
            ))
          )}
        </div>
      </GlassPanel>
    </div>
  );
}
