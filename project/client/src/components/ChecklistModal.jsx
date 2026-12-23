import { useEffect, useState } from 'react';
import {
  X,
  CheckSquareOffset,
  Plus,
  Trash,
  ArrowSquareOut,
  ListChecks,
} from '@phosphor-icons/react';
import { GlassPanel } from './GlassUI';

const CATEGORIES = ['Resume', 'Cover Letter', 'Transcript', 'Portfolio', 'Referral', 'Other'];

export function ChecklistModal({
  application,
  onClose,
  onAddItem,
  onToggleItem,
  onDeleteItem,
  onLoadTemplate,
}) {
  const [label, setLabel] = useState('');
  const [category, setCategory] = useState('Resume');
  const [documentUrl, setDocumentUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!application) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [application, onClose]);

  if (!application) return null;

  const list = application.checklist || [];
  const pct = application.checklistSummary?.percent ?? 0;

  const handleAdd = async (e) => {
    e.preventDefault();
    if (label.trim().length < 2) {
      setError('Checklist item label must be at least 2 characters.');
      return;
    }
    if (documentUrl.trim() && !/^https?:\/\//i.test(documentUrl.trim())) {
      setError('Document link must start with http:// or https://.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      await onAddItem(application.id, {
        label: label.trim(),
        category,
        completed: false,
        documentUrl: documentUrl.trim(),
      });
      setLabel('');
      setDocumentUrl('');
    } catch (err) {
      setError(err?.message || 'Could not add checklist item.');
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
              <CheckSquareOffset size={20} className="text-teal-300" weight="duotone" />
              Document &amp; Readiness Checklist — {application.company}
            </h2>
            <p className="text-xs text-slate-400">
              Resume Version:{' '}
              <span className="font-mono-num text-teal-300">
                {application.resumeVersion || 'Default_Resume_v1.pdf'}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close document checklist"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5 space-y-5">
          {/* Progress Bar */}
          <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.08] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold uppercase tracking-wider text-slate-300">
                Application Readiness Score
              </span>
              <span className="font-mono-num font-bold text-teal-300">
                {application.checklistSummary?.completed || 0}/{list.length} ({pct}%)
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-white/[0.08] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-teal-400 to-emerald-400 transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {/* Items */}
          {list.length === 0 ? (
            <div className="p-5 rounded-xl bg-white/[0.03] border border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-3">
              <p className="text-xs text-slate-400">No checklist items on this application yet.</p>
              <button
                type="button"
                onClick={() => onLoadTemplate(application.id)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-teal-400 text-slate-950 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ListChecks size={15} weight="bold" />
                Load 5-Item Standard Template
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {list.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-between gap-3"
                >
                  <label className="flex items-start gap-3 cursor-pointer min-w-0 flex-1">
                    <input
                      type="checkbox"
                      checked={Boolean(item.completed)}
                      onChange={(e) => onToggleItem(application.id, item.id, e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-teal-400 shrink-0 cursor-pointer"
                    />
                    <div className="min-w-0">
                      <span
                        className={`text-sm font-medium block ${
                          item.completed ? 'line-through text-slate-400' : 'text-white'
                        }`}
                      >
                        {item.label}
                      </span>
                      <div className="flex flex-wrap items-center gap-2 mt-1">
                        <span className="text-[10px] font-mono-num uppercase px-2 py-0.5 rounded bg-white/[0.06] text-teal-200">
                          {item.category}
                        </span>
                        {item.documentUrl && (
                          <a
                            href={item.documentUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[11px] text-sky-300 hover:text-sky-200 inline-flex items-center gap-1"
                          >
                            <span>Open Link</span>
                            <ArrowSquareOut size={12} />
                          </a>
                        )}
                      </div>
                    </div>
                  </label>

                  <button
                    type="button"
                    onClick={() => onDeleteItem(application.id, item.id)}
                    aria-label={`Remove ${item.label}`}
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/15 transition cursor-pointer shrink-0"
                  >
                    <Trash size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Add Custom Document Item */}
          <form onSubmit={handleAdd} className="pt-4 border-t border-white/[0.08] space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-teal-300">
              Add Document or Readiness Check
            </h3>
            {error && (
              <p className="text-xs text-rose-300 bg-rose-500/15 border border-rose-400/30 rounded-lg px-3 py-2">
                {error}
              </p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. Tailored System Design Portfolio"
                className="sm:col-span-2 px-3.5 py-2.5 rounded-xl text-sm glass-input"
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
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="url"
                value={documentUrl}
                onChange={(e) => setDocumentUrl(e.target.value)}
                placeholder="Optional cloud/GitHub link (https://...)"
                className="flex-1 px-3.5 py-2.5 rounded-xl text-sm glass-input"
              />
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <Plus size={16} weight="bold" />
                {saving ? 'Adding...' : 'Add Item'}
              </button>
            </div>
          </form>
        </div>
      </GlassPanel>
    </div>
  );
}
