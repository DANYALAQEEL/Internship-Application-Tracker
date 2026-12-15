import { useEffect, useState } from 'react';
import { Printer } from '@phosphor-icons/react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { AppShell } from '../components/AppShell';
import { GlassPanel, StatusBadge, SkeletonBlock, ErrorBanner } from '../components/GlassUI';

export function ReportPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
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

  return (
    <AppShell
      title="Printable Placement Report"
      subtitle="Clean summary ready for academic review or PDF export"
      actions={
        <button
          type="button"
          onClick={() => window.print()}
          className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 inline-flex items-center gap-2 transition cursor-pointer no-print"
        >
          <Printer size={16} weight="bold" />
          <span>Print / Save PDF</span>
        </button>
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
                InternTrack · Assignment 3 MERN Report
              </p>
              <h2 className="font-display text-2xl font-bold text-white mt-1">
                {user?.displayName} — Internship Summary
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                {user?.university || 'NUST SEECS'} · @{user?.username} · Generated{' '}
                {new Date().toLocaleDateString()}
              </p>
            </div>
            <div className="text-right font-mono-num text-xs text-slate-400">
              <p>Response Rate: {stats?.responseRate ?? 0}%</p>
              <p>Interview Rate: {stats?.interviewRate ?? 0}%</p>
              <p>Offer Rate: {stats?.offerRate ?? 0}%</p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              ['Total', stats?.total ?? 0],
              ['Applied', stats?.applied ?? 0],
              ['Under Review', stats?.underReview ?? 0],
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
                  <th className="py-2.5 px-3">Location</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Rounds</th>
                  <th className="py-2.5 pl-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.07] text-sm">
                {apps.map((app) => (
                  <tr key={app.id}>
                    <td className="py-3 pr-3 font-semibold text-white">{app.company}</td>
                    <td className="py-3 px-3 text-slate-300">{app.position}</td>
                    <td className="py-3 px-3 text-xs text-slate-400">{app.location}</td>
                    <td className="py-3 px-3 font-mono-num text-xs text-slate-300">
                      {app.applicationDate}
                    </td>
                    <td className="py-3 px-3 font-mono-num text-xs text-slate-300">
                      {app.interviews?.length || 0}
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
