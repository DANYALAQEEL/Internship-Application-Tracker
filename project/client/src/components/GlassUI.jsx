import { useEffect } from 'react';
import { CheckCircle, WarningCircle, Info, X } from '@phosphor-icons/react';

export function GlassPanel({ children, className = '', strong = false }) {
  return (
    <div className={`${strong ? 'glass-panel-strong' : 'glass-panel'} rounded-2xl ${className}`}>
      {children}
    </div>
  );
}

/**
 * BlurAdmin-inspired Circular KPI Ring Card
 */
export function KpiRingCard({
  label,
  value,
  percent = 0,
  sublabel = '',
  icon: Icon,
  accentColor = '#2dd4bf',
}) {
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
  const radius = 25;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <GlassPanel className="p-4 sm:p-5 flex items-center justify-between gap-2.5 transition-transform duration-200 hover:-translate-y-0.5">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <div className="relative w-13 h-13 shrink-0 flex items-center justify-center">
          <svg className="w-13 h-13 -rotate-90" viewBox="0 0 60 60" aria-hidden="true">
            <circle
              cx="30"
              cy="30"
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.09)"
              strokeWidth="4.5"
            />
            <circle
              cx="30"
              cy="30"
              r={radius}
              fill="none"
              stroke={accentColor}
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.16, 1, 0.3, 1)' }}
            />
          </svg>
          <span className="absolute text-[11px] font-mono-num font-semibold text-slate-200">
            {clamped}%
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold tracking-wide uppercase text-slate-400 leading-tight">
            {label}
          </p>
          <p className="text-2xl font-display font-bold text-white font-mono-num leading-tight mt-0.5">
            {value}
          </p>
          {sublabel && (
            <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{sublabel}</p>
          )}
        </div>
      </div>

      {Icon && (
        <div className="w-8 h-8 rounded-lg bg-white/[0.04] border border-white/[0.07] hidden sm:flex items-center justify-center shrink-0 text-slate-300/75">
          <Icon size={16} weight="duotone" />
        </div>
      )}
    </GlassPanel>
  );
}

const STATUS_STYLES = {
  Wishlist: 'bg-slate-500/20 text-slate-200 border-slate-400/30',
  Applied: 'bg-sky-500/15 text-sky-300 border-sky-400/25',
  'Online Assessment': 'bg-cyan-500/15 text-cyan-200 border-cyan-400/30',
  'Under Review': 'bg-amber-500/15 text-amber-300 border-amber-400/25',
  Interview: 'bg-teal-500/20 text-teal-200 border-teal-400/35',
  Offered: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35',
  Rejected: 'bg-rose-500/15 text-rose-300 border-rose-400/25',
  Scheduled: 'bg-teal-500/20 text-teal-200 border-teal-400/35',
  Passed: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35',
  Pending: 'bg-amber-500/15 text-amber-300 border-amber-400/25',
  Failed: 'bg-rose-500/15 text-rose-300 border-rose-400/25',
  overdue: 'bg-rose-500/20 text-rose-200 border-rose-400/40',
  due_today: 'bg-amber-500/20 text-amber-200 border-amber-400/40',
  due_soon: 'bg-amber-500/15 text-amber-200 border-amber-400/30',
  upcoming: 'bg-sky-500/15 text-sky-200 border-sky-400/25',
  completed: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35',
  High: 'bg-rose-500/15 text-rose-200 border-rose-400/25',
  Medium: 'bg-amber-500/15 text-amber-200 border-amber-400/25',
  Low: 'bg-slate-500/20 text-slate-300 border-slate-400/20',
};

export function StatusBadge({ status, className = '' }) {
  const style = STATUS_STYLES[status] || 'bg-slate-500/20 text-slate-300 border-slate-400/20';
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${style} ${className}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-85" />
      {status}
    </span>
  );
}

export function SkeletonBlock({ className = 'h-4 w-full' }) {
  return <div className={`animate-pulse rounded-lg bg-white/[0.07] ${className}`} />;
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <GlassPanel key={i} className="p-5 flex items-center gap-4">
            <SkeletonBlock className="w-14 h-14 rounded-full shrink-0" />
            <div className="flex-1 space-y-2">
              <SkeletonBlock className="h-3 w-20" />
              <SkeletonBlock className="h-6 w-14" />
            </div>
          </GlassPanel>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <GlassPanel className="lg:col-span-7 p-6 space-y-4">
          <SkeletonBlock className="h-5 w-44" />
          <SkeletonBlock className="h-56 w-full rounded-xl" />
        </GlassPanel>
        <GlassPanel className="lg:col-span-5 p-6 space-y-4">
          <SkeletonBlock className="h-5 w-40" />
          <SkeletonBlock className="h-56 w-full rounded-xl" />
        </GlassPanel>
      </div>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <GlassPanel className="p-10 text-center flex flex-col items-center justify-center gap-3">
      {Icon && (
        <div className="w-12 h-12 rounded-2xl bg-teal-500/10 border border-teal-400/20 flex items-center justify-center text-teal-300">
          <Icon size={24} weight="duotone" />
        </div>
      )}
      <h3 className="font-display text-lg font-semibold text-white">{title}</h3>
      <p className="text-sm text-slate-400 max-w-md">{description}</p>
      {action && <div className="mt-2">{action}</div>}
    </GlassPanel>
  );
}

export function ErrorBanner({ message, onRetry }) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm text-rose-200"
    >
      <div className="flex items-center gap-2.5">
        <WarningCircle size={20} weight="fill" className="text-rose-400 shrink-0" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/30 text-xs font-semibold text-rose-100 transition cursor-pointer active:scale-[0.98]"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function ToastBanner({ toast, onDismiss }) {
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(onDismiss, 4200);
    return () => clearTimeout(t);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const isError = toast.type === 'error';
  const isInfo = toast.type === 'info';
  const Icon = isError ? WarningCircle : isInfo ? Info : CheckCircle;
  const tone = isError
    ? 'border-rose-400/35 bg-rose-950/90 text-rose-100'
    : isInfo
      ? 'border-sky-400/35 bg-slate-900/90 text-sky-100'
      : 'border-teal-400/40 bg-slate-900/90 text-teal-100';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border px-4 py-3 shadow-2xl backdrop-blur-xl flex items-center gap-3 text-sm ${tone}`}
    >
      <Icon
        size={20}
        weight="fill"
        className={isError ? 'text-rose-400 shrink-0' : isInfo ? 'text-sky-400 shrink-0' : 'text-teal-400 shrink-0'}
      />
      <span className="flex-1">{toast.message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="text-slate-400 hover:text-white transition cursor-pointer"
      >
        <X size={16} />
      </button>
    </div>
  );
}
