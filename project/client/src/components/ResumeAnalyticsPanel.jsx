import { FilePdf } from '@phosphor-icons/react';
import { GlassPanel } from './GlassUI';

export function ResumeAnalyticsPanel({ analytics }) {
  const versions = analytics?.versions || [];
  const impact = analytics?.readinessImpact || {
    highReadinessRate: 0,
    lowReadinessRate: 0,
  };

  return (
    <GlassPanel className="p-5 sm:p-6 flex flex-col justify-between h-full space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-slate-100">
            Resume &amp; Readiness Conversion
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Interview callback rate by resume version tag
          </p>
        </div>
        <span className="text-[11px] font-mono-num px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/25 text-emerald-200">
          80%+ Ready: {impact.highReadinessRate}%
        </span>
      </div>

      {versions.length === 0 ? (
        <p className="text-xs text-slate-400 py-6 text-center">
          Tag resume versions on your applications to compare callback rates.
        </p>
      ) : (
        <div className="space-y-3">
          {versions.slice(0, 4).map((v) => (
            <div key={v.resumeVersion} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="inline-flex items-center gap-1.5 text-slate-200 font-mono-num truncate">
                  <FilePdf size={14} className="text-teal-300 shrink-0" />
                  <span className="truncate">{v.resumeVersion}</span>
                </span>
                <span className="font-mono-num text-slate-300 shrink-0">
                  {v.interviews}/{v.total} ({v.callbackRate}%)
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
                <div
                  className="h-full rounded-full bg-teal-400 transition-all duration-500"
                  style={{ width: `${v.callbackRate}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </GlassPanel>
  );
}
