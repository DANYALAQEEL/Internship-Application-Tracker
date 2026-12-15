import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, Clock, VideoCamera, ArrowRight } from '@phosphor-icons/react';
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

const OUTCOMES = ['Scheduled', 'Passed', 'Pending', 'Failed'];

export function InterviewsPage() {
  const [interviews, setInterviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch('/api/applications/interviews/upcoming');
      setInterviews(data.interviews || []);
    } catch (err) {
      setError(err.message || 'Could not load interview schedule.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleOutcomeChange = async (iv, outcome) => {
    try {
      await apiFetch(`/api/applications/${iv.applicationId}/interviews/${iv.id}`, {
        method: 'PATCH',
        body: { outcome },
      });
      setInterviews((list) =>
        list.map((item) => (item.id === iv.id ? { ...item, outcome } : item))
      );
      setToast({ type: 'success', message: `${iv.company} round updated to ${outcome}.` });
    } catch (err) {
      setToast({ type: 'error', message: err.message || 'Update failed.' });
    }
  };

  return (
    <AppShell
      title="Interview Schedule"
      subtitle="Track every technical screen, architecture panel, and HR call across your pipeline"
      actions={
        <Link
          to="/applications"
          className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-teal-200 bg-teal-500/15 hover:bg-teal-500/25 border border-teal-400/25 inline-flex items-center gap-1.5 transition"
        >
          <span>Manage Applications</span>
          <ArrowRight size={15} />
        </Link>
      }
    >
      {error && (
        <div className="mb-5">
          <ErrorBanner message={error} onRetry={load} />
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <GlassPanel key={i} className="p-5">
              <SkeletonBlock className="h-14 w-full" />
            </GlassPanel>
          ))}
        </div>
      ) : interviews.length === 0 ? (
        <EmptyState
          icon={CalendarCheck}
          title="No interviews scheduled yet"
          description="Open any application in the Applications page and click its Rounds counter to log an interview."
          action={
            <Link
              to="/applications"
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-teal-400 text-slate-950"
            >
              Go to Applications
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {interviews.map((iv) => (
            <GlassPanel
              key={iv.id}
              className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-display text-base font-bold text-white">{iv.company}</span>
                  <span className="text-xs text-slate-400">·</span>
                  <span className="text-sm font-semibold text-teal-300">{iv.round}</span>
                  <StatusBadge status={iv.outcome} />
                </div>
                <p className="text-xs text-slate-300">{iv.position}</p>
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 pt-0.5">
                  <span className="inline-flex items-center gap-1.5 font-mono-num text-slate-200">
                    <Clock size={14} className="text-teal-300" />
                    {new Date(iv.scheduledAt).toLocaleString()}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <VideoCamera size={14} className="text-sky-300" />
                    {iv.mode}
                  </span>
                  {iv.interviewer && <span>Interviewer: {iv.interviewer}</span>}
                </div>
                {iv.notes && <p className="text-xs text-slate-400 pt-1">{iv.notes}</p>}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <label className="text-xs text-slate-400">Outcome:</label>
                <select
                  aria-label={`Outcome for ${iv.company} ${iv.round}`}
                  value={iv.outcome}
                  onChange={(e) => handleOutcomeChange(iv, e.target.value)}
                  className="px-3 py-1.5 rounded-xl text-xs glass-input"
                >
                  {OUTCOMES.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>
            </GlassPanel>
          ))}
        </div>
      )}

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </AppShell>
  );
}
