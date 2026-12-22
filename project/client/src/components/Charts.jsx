import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  BarChart,
  Bar,
} from 'recharts';
import { GlassPanel } from './GlassUI';

const STATUS_PALETTE = [
  { key: 'Offered', label: 'Offers Received', color: '#34d399' },
  { key: 'Interview', label: 'Interview Stage', color: '#209e91' },
  { key: 'Online Assessment', label: 'Online Assessment', color: '#22d3ee' },
  { key: 'Under Review', label: 'Under Review', color: '#38bdf8' },
  { key: 'Applied', label: 'Applied', color: '#94a3b8' },
  { key: 'Wishlist', label: 'Wishlist / Saved', color: '#64748b' },
  { key: 'Rejected', label: 'Closed / Rejected', color: '#fb7185' },
];

export function StatusDonutPanel({
  title = 'Pipeline Channels',
  subtitle = '',
  counts = {},
  total = 0,
}) {
  const data = STATUS_PALETTE.map((item) => {
    const value = Number(counts[item.key] || 0);
    const pct = total > 0 ? Math.round((value / total) * 100) : 0;
    return { ...item, value, pct };
  });

  const nonZero = data.filter((d) => d.value > 0);
  const chartData = nonZero.length > 0 ? nonZero : [{ label: 'No Data', value: 1, color: '#1e3a46' }];

  return (
    <GlassPanel className="p-5 sm:p-6 flex flex-col justify-between h-full">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-slate-100">
            {title}
          </h3>
          {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
        </div>
        <span className="text-xs font-mono-num px-2.5 py-1 rounded-lg bg-white/[0.05] border border-white/[0.08] text-teal-300 whitespace-nowrap shrink-0">
          {total} total
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
        <div className="sm:col-span-5 flex items-center justify-center">
          <div className="relative w-48 h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  dataKey="value"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={82}
                  paddingAngle={nonZero.length > 1 ? 3 : 0}
                  stroke="rgba(8,18,23,0.75)"
                  strokeWidth={2}
                >
                  {chartData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'rgba(9, 19, 25, 0.94)',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#e6f0f2',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-2xl font-display font-bold text-white font-mono-num">{total}</span>
              <span className="text-[11px] uppercase tracking-wider text-slate-400">Records</span>
            </div>
          </div>
        </div>

        <div className="sm:col-span-7 space-y-3.5">
          {data.map((item) => (
            <div key={item.key} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 text-slate-200 font-medium">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.label}
                </span>
                <span className="font-mono-num text-slate-300">
                  {item.value} <span className="text-slate-500">({item.pct}%)</span>
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${item.pct}%`, backgroundColor: item.color }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </GlassPanel>
  );
}

export function VelocityAreaChart({ timeline = [], title = 'Application Velocity' }) {
  const safeData =
    timeline.length > 0
      ? timeline
      : [
          { month: '2026-10', count: 0 },
          { month: '2026-11', count: 0 },
        ];

  return (
    <GlassPanel className="p-5 sm:p-6 flex flex-col justify-between h-full">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-slate-100">
          {title}
        </h3>
        <span className="text-[11px] font-mono-num text-slate-400">Monthly</span>
      </div>
      <div className="h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={safeData} margin={{ top: 8, right: 12, left: -22, bottom: 0 }}>
            <defs>
              <linearGradient id="tealAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2dd4bf" stopOpacity={0.42} />
                <stop offset="100%" stopColor="#209e91" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis
              dataKey="month"
              tick={{ fill: '#94a3b8', fontSize: 11 }}
              axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
              tickLine={false}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fill: '#94a3b8', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: 'rgba(9, 19, 25, 0.94)',
                border: '1px solid rgba(255,255,255,0.12)',
                borderRadius: '10px',
                fontSize: '12px',
                color: '#e6f0f2',
              }}
            />
            <Area
              type="monotone"
              dataKey="count"
              name="Applications"
              stroke="#2dd4bf"
              strokeWidth={2.2}
              fill="url(#tealAreaGrad)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </GlassPanel>
  );
}

export function TopCompaniesBarChart({ companies = [] }) {
  const safeData = companies.length > 0 ? companies : [{ company: 'No data', count: 0 }];
  return (
    <GlassPanel className="p-5 sm:p-6 h-full flex flex-col justify-between">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-slate-100">
          Top Companies
        </h3>
        <span className="text-[11px] font-mono-num text-slate-400">Cohort</span>
      </div>
      <div className="h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={safeData} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis
              dataKey="company"
              tick={{ fill: '#94a3b8', fontSize: 11 }}
              axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
              tickLine={false}
              interval={0}
              tickFormatter={(v) => String(v).split(' ')[0]}
            />
            <YAxis allowDecimals={false} tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip
              contentStyle={{
                backgroundColor: 'rgba(9, 19, 25, 0.94)',
                border: '1px solid rgba(255,255,255,0.12)',
                borderRadius: '10px',
                fontSize: '12px',
                color: '#e6f0f2',
              }}
            />
            <Bar dataKey="count" name="Applications" fill="#209e91" radius={[6, 6, 0, 0]} maxBarSize={38} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </GlassPanel>
  );
}
