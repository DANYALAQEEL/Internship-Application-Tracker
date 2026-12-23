import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Compass,
  ArrowLeft,
  UserCircle,
  ShieldCheck,
  SignIn,
  UserPlus,
} from '@phosphor-icons/react';
import { useAuth } from '../context/AuthContext';
import { GlassPanel, ErrorBanner } from '../components/GlassUI';

export function AuthPage() {
  const { login, register, demoLogin } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const portalHint = searchParams.get('portal');

  const [tab, setTab] = useState('login');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  const [regForm, setRegForm] = useState({
    username: '',
    displayName: '',
    email: '',
    password: '',
    university: 'NUST SEECS',
    graduationYear: 2028,
  });

  const redirectAfterAuth = (user) => {
    if (portalHint === 'admin' && user?.role === 'admin') {
      navigate('/admin', { replace: true });
    } else if (user?.role === 'admin' && portalHint === 'admin') {
      navigate('/admin', { replace: true });
    } else {
      navigate(user?.role === 'admin' ? '/admin' : '/dashboard', { replace: true });
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await login(identifier, password);
      redirectAfterAuth(res.user);
    } catch (err) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setFieldErrors({});
    setBusy(true);
    try {
      const res = await register(regForm);
      redirectAfterAuth(res.user);
    } catch (err) {
      setError(err.message || 'Registration failed.');
      if (err.errors) setFieldErrors(err.errors);
    } finally {
      setBusy(false);
    }
  };

  const handleDemo = async (account) => {
    setError('');
    setBusy(true);
    try {
      const res = await demoLogin(account);
      navigate(account === 'admin' ? '/admin' : '/dashboard', { replace: true });
      return res;
    } catch (err) {
      setError(err.message || 'Demo sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md space-y-5">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-teal-300 transition"
          >
            <ArrowLeft size={15} />
            <span>Back to Public Board</span>
          </Link>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-teal-400 to-emerald-600 flex items-center justify-center text-slate-950">
              <Compass size={16} weight="bold" />
            </div>
            <span className="font-display font-bold text-sm text-white">
              Intern<span className="text-teal-300">Track</span>
            </span>
          </div>
        </div>

        <GlassPanel strong className="p-6 sm:p-7 space-y-5">
          <div>
            <h1 className="font-display text-2xl font-bold text-white">
              {portalHint === 'admin' ? 'Admin & Workspace Sign In' : 'Sign in to InternTrack'}
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              {portalHint === 'admin'
                ? 'Use the Career Placement Office admin account to manage cohort analytics and public postings.'
                : 'Access your personal internship pipeline, interview schedule, and reports.'}
            </p>
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 p-1 rounded-xl bg-white/[0.05] border border-white/[0.08]">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError('');
              }}
              className={`py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                tab === 'login' ? 'bg-teal-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setError('');
              }}
              className={`py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                tab === 'register'
                  ? 'bg-teal-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && <ErrorBanner message={error} />}

          {tab === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Username or Email
                </label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="danyal or danyal.aqeel@seecs.edu.pk"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm glass-input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm glass-input"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl text-sm font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 disabled:opacity-50 inline-flex items-center justify-center gap-2 transition cursor-pointer active:scale-[0.98]"
              >
                <SignIn size={17} weight="bold" />
                {busy ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Username</label>
                  <input
                    type="text"
                    required
                    value={regForm.username}
                    onChange={(e) => setRegForm({ ...regForm, username: e.target.value })}
                    placeholder="lowercase_id"
                    className="w-full px-3 py-2 rounded-xl text-sm glass-input"
                  />
                  {fieldErrors.username && (
                    <p className="text-[11px] text-rose-400 mt-1">{fieldErrors.username}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Display Name
                  </label>
                  <input
                    type="text"
                    required
                    value={regForm.displayName}
                    onChange={(e) => setRegForm({ ...regForm, displayName: e.target.value })}
                    placeholder="Full Name"
                    className="w-full px-3 py-2 rounded-xl text-sm glass-input"
                  />
                  {fieldErrors.displayName && (
                    <p className="text-[11px] text-rose-400 mt-1">{fieldErrors.displayName}</p>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={regForm.email}
                  onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                  placeholder="student@seecs.edu.pk"
                  className="w-full px-3 py-2 rounded-xl text-sm glass-input"
                />
                {fieldErrors.email && (
                  <p className="text-[11px] text-rose-400 mt-1">{fieldErrors.email}</p>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Password (8+ characters)
                </label>
                <input
                  type="password"
                  required
                  value={regForm.password}
                  onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                  placeholder="Minimum 8 characters"
                  className="w-full px-3 py-2 rounded-xl text-sm glass-input"
                />
                {fieldErrors.password && (
                  <p className="text-[11px] text-rose-400 mt-1">{fieldErrors.password}</p>
                )}
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl text-sm font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 disabled:opacity-50 inline-flex items-center justify-center gap-2 transition cursor-pointer active:scale-[0.98]"
              >
                <UserPlus size={17} weight="bold" />
                {busy ? 'Creating account...' : 'Create Student Account'}
              </button>
            </form>
          )}

          {/* One-click Demo Accounts */}
          <div className="pt-4 border-t border-white/[0.08] space-y-2.5">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span className="uppercase tracking-wider font-semibold">Quick Demo Accounts</span>
              <span className="font-mono-num">InternTrack#2026</span>
            </div>

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDemo('danyal')}
                className="w-full px-3.5 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] flex items-center justify-between text-left transition cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <UserCircle size={19} className="text-teal-300" weight="duotone" />
                  <span className="text-xs font-semibold text-white">Danyal Aqeel</span>
                </span>
                <span className="text-[11px] font-mono-num text-teal-300">Lead · 6 apps</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => handleDemo('murshad')}
                className="w-full px-3.5 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] flex items-center justify-between text-left transition cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <UserCircle size={19} className="text-cyan-300" weight="duotone" />
                  <span className="text-xs font-semibold text-white">Murshad Aziz</span>
                </span>
                <span className="text-[11px] font-mono-num text-cyan-300">Member · 2 apps</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => handleDemo('manahil')}
                className="w-full px-3.5 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] flex items-center justify-between text-left transition cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <UserCircle size={19} className="text-sky-300" weight="duotone" />
                  <span className="text-xs font-semibold text-white">Manahil Faran</span>
                </span>
                <span className="text-[11px] font-mono-num text-sky-300">Member · 2 apps</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => handleDemo('admin')}
                className="w-full px-3.5 py-2 rounded-xl bg-emerald-500/12 hover:bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-between text-left transition cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <ShieldCheck size={19} className="text-emerald-300" weight="duotone" />
                  <span className="text-xs font-semibold text-emerald-100">
                    Career Placement Office
                  </span>
                </span>
                <span className="text-[11px] font-mono-num text-emerald-300">Admin Portal</span>
              </button>
            </div>
          </div>
        </GlassPanel>
      </div>
    </div>
  );
}
