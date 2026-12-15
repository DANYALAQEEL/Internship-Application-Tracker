import { useState } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import {
  SquaresFour,
  Briefcase,
  CalendarCheck,
  FileText,
  ShieldCheck,
  GlobeHemisphereWest,
  SignOut,
  List,
  X,
  Compass,
} from '@phosphor-icons/react';
import { useAuth } from '../context/AuthContext';

export function AppShell({ title, subtitle, actions, children }) {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: SquaresFour },
    { to: '/applications', label: 'Applications', icon: Briefcase },
    { to: '/interviews', label: 'Interviews', icon: CalendarCheck },
    { to: '/report', label: 'Printable Report', icon: FileText },
  ];

  const handleSignOut = async () => {
    await logout();
    navigate('/');
  };

  const initials = (user?.displayName || user?.username || 'IT')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/[0.08]">
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-400 to-emerald-600 flex items-center justify-center text-slate-950 shadow-md">
            <Compass size={19} weight="bold" />
          </div>
          <div className="leading-none">
            <span className="font-display font-bold text-base tracking-tight text-white">
              Intern<span className="text-teal-300">Track</span>
            </span>
            <span className="block text-[10px] font-mono-num uppercase tracking-widest text-slate-400 mt-0.5">
              MERN v3.0
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
          aria-label="Close navigation"
        >
          <X size={20} />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Workspace navigation">
        <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
          Workspace
        </p>
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-teal-500/18 text-teal-200 border border-teal-400/30 shadow-[inset_3px_0_0_#2dd4bf]'
                    : 'text-slate-300/85 hover:text-white hover:bg-white/[0.05] border border-transparent'
                }`
              }
            >
              <Icon size={18} weight="duotone" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}

        <div className="pt-4 mt-4 border-t border-white/[0.07] space-y-1">
          <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
            Portals
          </p>
          <NavLink
            to="/admin"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/35 shadow-[inset_3px_0_0_#34d399]'
                  : 'text-slate-300/85 hover:text-white hover:bg-white/[0.05] border border-transparent'
              }`
            }
          >
            <span className="flex items-center gap-3">
              <ShieldCheck size={18} weight="duotone" />
              <span>Admin Portal</span>
            </span>
            <span className="text-[10px] font-mono-num uppercase px-1.5 py-0.5 rounded bg-white/[0.06] text-slate-400">
              {isAdmin ? 'Unlocked' : 'Role'}
            </span>
          </NavLink>

          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-300/85 hover:text-white hover:bg-white/[0.05] transition"
          >
            <GlobeHemisphereWest size={18} weight="duotone" />
            <span>Public Board</span>
          </Link>
        </div>
      </nav>

      <div className="p-3 border-t border-white/[0.08]">
        <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.07] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-teal-500/20 border border-teal-400/35 flex items-center justify-center text-xs font-mono-num font-bold text-teal-200 shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">{user?.displayName}</p>
              <p className="text-[11px] text-slate-400 truncate">
                @{user?.username} ·{' '}
                <span className={isAdmin ? 'text-emerald-300 font-medium' : 'text-teal-300'}>
                  {user?.role}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            title="Sign out"
            aria-label="Sign out"
            className="p-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 transition cursor-pointer shrink-0"
          >
            <SignOut size={17} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-[100dvh] flex">
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 glass-sidebar sticky top-0 h-[100dvh] no-print">
        {renderSidebarContent()}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden no-print">
          <div
            className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 max-w-[82vw] h-full glass-sidebar shadow-2xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 lg:px-8 border-b border-white/[0.08] bg-[#09151c]/70 backdrop-blur-xl flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-white/[0.05] border border-white/[0.08] text-slate-200 hover:bg-white/[0.1] cursor-pointer"
              aria-label="Open navigation"
            >
              <List size={20} />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-bold tracking-tight text-white truncate">
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs text-slate-400 truncate hidden sm:block">{subtitle}</p>
              )}
            </div>
          </div>
          {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
