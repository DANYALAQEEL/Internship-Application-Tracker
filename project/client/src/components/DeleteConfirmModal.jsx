import { Warning, X } from '@phosphor-icons/react';
import { GlassPanel } from './GlassUI';

export function DeleteConfirmModal({ target, onCancel, onConfirm, busy }) {
  if (!target) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <GlassPanel strong className="w-full max-w-md p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-400/30 flex items-center justify-center text-rose-400 shrink-0">
              <Warning size={20} weight="fill" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-white">Delete Application?</h2>
              <p className="text-xs text-slate-400">This action permanently removes the record.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        <p className="text-sm text-slate-300">
          Remove <span className="font-semibold text-white">{target.company}</span> —{' '}
          <span className="text-slate-200">{target.position}</span> and its logged interview rounds?
        </p>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl text-sm font-medium text-slate-300 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-50 cursor-pointer active:scale-[0.98]"
          >
            {busy ? 'Deleting...' : 'Delete Record'}
          </button>
        </div>
      </GlassPanel>
    </div>
  );
}
