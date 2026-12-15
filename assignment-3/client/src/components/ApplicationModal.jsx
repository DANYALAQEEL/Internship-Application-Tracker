import { useEffect, useState } from 'react';
import { X, FloppyDisk } from '@phosphor-icons/react';
import { GlassPanel } from './GlassUI';

const STATUSES = ['Applied', 'Under Review', 'Interview', 'Offered', 'Rejected'];
const PRIORITIES = ['Low', 'Medium', 'High'];
const WORK_MODES = ['Hybrid', 'Onsite', 'Remote'];

const EMPTY_FORM = {
  company: '',
  position: '',
  location: '',
  applicationDate: new Date().toISOString().slice(0, 10),
  status: 'Applied',
  priority: 'Medium',
  workMode: 'Hybrid',
  stipend: '',
  followUpDate: '',
  jobUrl: '',
  notes: '',
};

export function ApplicationModal({ open, initialData, onClose, onSubmit, submitting }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (open) {
      if (initialData) {
        setForm({
          company: initialData.company || '',
          position: initialData.position || '',
          location: initialData.location || '',
          applicationDate: initialData.applicationDate || new Date().toISOString().slice(0, 10),
          status: initialData.status || 'Applied',
          priority: initialData.priority || 'Medium',
          workMode: initialData.workMode || 'Hybrid',
          stipend: initialData.stipend || '',
          followUpDate: initialData.followUpDate || '',
          jobUrl: initialData.jobUrl || '',
          notes: initialData.notes || '',
        });
      } else {
        setForm({ ...EMPTY_FORM, applicationDate: new Date().toISOString().slice(0, 10) });
      }
      setErrors({});
    }
  }, [open, initialData]);

  if (!open) return null;

  const validateClient = () => {
    const nextErrors = {};
    if (form.company.trim().length < 2 || form.company.trim().length > 50) {
      nextErrors.company = 'Company name must be between 2 and 50 characters.';
    }
    if (form.position.trim().length < 2 || form.position.trim().length > 50) {
      nextErrors.position = 'Job position must be between 2 and 50 characters.';
    }
    if (form.location.trim().length < 1 || form.location.trim().length > 50) {
      nextErrors.location = 'Location is required (max 50 characters).';
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.applicationDate)) {
      nextErrors.applicationDate = 'Valid application date is required.';
    }
    if (form.jobUrl.trim() && !/^https?:\/\//i.test(form.jobUrl.trim())) {
      nextErrors.jobUrl = 'Job URL must start with http:// or https://.';
    }
    if (form.notes.length > 300) {
      nextErrors.notes = 'Notes cannot exceed 300 characters.';
    }
    return nextErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const clientErrors = validateClient();
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }
    try {
      await onSubmit({
        ...form,
        company: form.company.trim(),
        position: form.position.trim(),
        location: form.location.trim(),
        jobUrl: form.jobUrl.trim(),
        stipend: form.stipend.trim(),
        notes: form.notes.trim(),
      });
    } catch (err) {
      if (err?.errors) {
        setErrors(err.errors);
      } else {
        setErrors({ _general: err?.message || 'Unable to save application.' });
      }
    }
  };

  const setField = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    if (errors[key]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="app-modal-title"
    >
      <GlassPanel strong className="w-full max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div>
            <h2 id="app-modal-title" className="font-display text-lg font-bold text-white">
              {initialData ? 'Edit Application' : 'Add Internship Application'}
            </h2>
            <p className="text-xs text-slate-400">
              Validated on both client and MongoDB server schema.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-4">
          {errors._general && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/30 text-xs text-rose-200">
              {errors._general}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Company Name <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                value={form.company}
                onChange={(e) => setField('company', e.target.value)}
                placeholder="e.g. Systems Limited"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm glass-input"
              />
              {errors.company && <p className="text-xs text-rose-400 mt-1">{errors.company}</p>}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Job Position <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                value={form.position}
                onChange={(e) => setField('position', e.target.value)}
                placeholder="e.g. Software Engineering Intern"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm glass-input"
              />
              {errors.position && <p className="text-xs text-rose-400 mt-1">{errors.position}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Location <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                value={form.location}
                onChange={(e) => setField('location', e.target.value)}
                placeholder="Islamabad (Hybrid)"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm glass-input"
              />
              {errors.location && <p className="text-xs text-rose-400 mt-1">{errors.location}</p>}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Applied Date <span className="text-rose-400">*</span>
              </label>
              <input
                type="date"
                value={form.applicationDate}
                onChange={(e) => setField('applicationDate', e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm glass-input font-mono-num"
              />
              {errors.applicationDate && (
                <p className="text-xs text-rose-400 mt-1">{errors.applicationDate}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Status</label>
              <select
                value={form.status}
                onChange={(e) => setField('status', e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm glass-input"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Work Mode</label>
              <select
                value={form.workMode}
                onChange={(e) => setField('workMode', e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm glass-input"
              >
                {WORK_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Priority</label>
              <select
                value={form.priority}
                onChange={(e) => setField('priority', e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm glass-input"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Follow-up Date
              </label>
              <input
                type="date"
                value={form.followUpDate}
                onChange={(e) => setField('followUpDate', e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm glass-input font-mono-num"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Stipend (optional)
              </label>
              <input
                type="text"
                value={form.stipend}
                onChange={(e) => setField('stipend', e.target.value)}
                placeholder="e.g. PKR 65,000/mo"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm glass-input"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Job Posting URL (optional)
              </label>
              <input
                type="url"
                value={form.jobUrl}
                onChange={(e) => setField('jobUrl', e.target.value)}
                placeholder="https://company.com/careers"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm glass-input"
              />
              {errors.jobUrl && <p className="text-xs text-rose-400 mt-1">{errors.jobUrl}</p>}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-slate-300">Notes &amp; Follow-ups</label>
              <span className="text-[11px] font-mono-num text-slate-400">
                {form.notes.length}/300
              </span>
            </div>
            <textarea
              rows={3}
              maxLength={300}
              value={form.notes}
              onChange={(e) => setField('notes', e.target.value)}
              placeholder="Referral details, recruiter contact, prep notes..."
              className="w-full px-3.5 py-2.5 rounded-xl text-sm glass-input resize-none"
            />
            {errors.notes && <p className="text-xs text-rose-400 mt-1">{errors.notes}</p>}
          </div>

          <div className="pt-3 border-t border-white/[0.08] flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium text-slate-300 hover:text-white bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl text-sm font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 disabled:opacity-50 transition inline-flex items-center gap-2 cursor-pointer active:scale-[0.98]"
            >
              <FloppyDisk size={17} weight="bold" />
              {submitting ? 'Saving...' : initialData ? 'Save Changes' : 'Save Application'}
            </button>
          </div>
        </form>
      </GlassPanel>
    </div>
  );
}
