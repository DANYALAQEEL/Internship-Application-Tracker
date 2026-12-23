import { useEffect, useState } from 'react';
import { Printer, FileCsv, BracketsCurly, LockKey } from '@phosphor-icons/react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { AppShell } from '../components/AppShell';
import { GlassPanel, StatusBadge, SkeletonBlock, ErrorBanner } from '../components/GlassUI';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export function ReportPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [includePrivate, setIncludePrivate] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch('/api/applications?sort=newest')
      .then(setData)
      .catch((err) => setError(err.message || 'Unable to generate report.'))
      .finally(() => setLoading(false));
  }, []);

  const stats = data?.stats;
  const apps = data?.applications || [];

  const triggerDownload = (format) => {
    const qs = includePrivate ? '?includePrivate=true' : '';
    window.open(`${API_BASE}/api/exports/applications.${format}${qs}`, '_blank', 'noopener');
  };

  return (
    <AppShell
      title="Export & Placement Report"
      actions={
        <div className="flex flex-wrap items-center gap-2 no-print">
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.05] border border-white/[0.08] text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              aria-label="Include private notes in downloads and printed reports"
              checked={includePrivate}
              onChange={(e) => setIncludePrivate(e.target.checked)}
              className="accent-teal-400"
            />
            <LockKey size={13} className="text-teal-300" />
            <span className="hidden sm:inline">Include Private Vault</span>
            <span className="sm:hidden">Private</span>
          </label>

          <button
            type="button"
            onClick={() => triggerDownload('csv')}
            className="px-3 py-2 rounded-xl text-xs font-semibold text-teal-200 bg-teal-500/15 hover:bg-teal-500/25 border border-teal-400/30 inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <FileCsv size={16} weight="bold" />
            <span>CSV</span>
          </button>

          <button
            type="button"
            onClick={() => triggerDownload('json')}
            className="px-3 py-2 rounded-xl text-xs font-semibold text-sky-200 bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <BracketsCurly size={16} weight="bold" />
            <span>JSON</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <Printer size={16} weight="bold" />
            <span>Print / PDF</span>
          </button>
        </div>
      }
    >
      {error && <ErrorBanner message={error} />}

      {loading ? (
        <GlassPanel className="p-6 space-y-4">
          <SkeletonBlock className="h-8 w-64" />
          <SkeletonBlock className="h-44 w-full" />
        </GlassPanel>
      ) : (
        <GlassPanel strong className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.1] pb-5">
            <div>
              <p className="text-xs font-mono-num uppercase tracking-widest text-teal-300">
                InternTrack · CS-344 Group Project Report
              </p>
              <h2 className="font-display text-2xl font-bold text-white mt-1">
                {user?.displayName} — Internship Pipeline Summary
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                {user?.university || 'NUST SEECS'} · @{user?.username} · Generated{' '}
                {new Date().toLocaleDateString()}
              </p>
            </div>
            <div className="text-right font-mono-num text-xs text-slate-400">
              <p>Response Rate: {stats?.responseRate ?? 0}%</p>
              <p>Interview Rate: {stats?.interviewRate ?? 0}%</p>
              <p>Avg Docs Readiness: {stats?.avgReadiness ?? 0}%</p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
            {[
              ['Total', stats?.total ?? 0],
              ['Applied', stats?.applied ?? 0],
              ['OA', stats?.onlineAssessment ?? 0],
              ['Review', stats?.underReview ?? 0],
              ['Interview', stats?.interview ?? 0],
              ['Offered', stats?.offered ?? 0],
            ].map(([label, val]) => (
              <div
                key={label}
                className="p-3.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-center"
              >
                <p className="text-[11px] uppercase tracking-wider text-slate-400">{label}</p>
                <p className="font-display text-2xl font-bold font-mono-num text-white mt-1">
                  {val}
                </p>
              </div>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.1] text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="py-2.5 pr-3">Company</th>
                  <th className="py-2.5 px-3">Position</th>
                  <th className="py-2.5 px-3">Resume Tag</th>
                  <th className="py-2.5 px-3">Ready</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 pl-3 text-right">Stage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.07] text-sm">
                {apps.map((app) => (
                  <tr key={app.id}>
                    <td className="py-3 pr-3 font-semibold text-white">
                      {app.company}
                      {includePrivate && app.privateNotes && (
                        <p className="text-xs font-normal text-teal-300 mt-0.5">
                          [Private] {app.privateNotes}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-3 text-slate-300">{app.position}</td>
                    <td className="py-3 px-3 font-mono-num text-xs text-slate-400">
                      {app.resumeVersion || '—'}
                    </td>
                    <td className="py-3 px-3 font-mono-num text-xs text-teal-300">
                      {app.checklistSummary?.percent ?? 0}%
                    </td>
                    <td className="py-3 px-3 font-mono-num text-xs text-slate-300">
                      {app.applicationDate}
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <StatusBadge status={app.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassPanel>
      )}
    </AppShell>
  );
}
