import { useEffect, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Bot, CheckCircle2, FileDown, Layers, Moon, ShieldCheck, Sun } from 'lucide-react';
import { toast } from 'sonner';
import { authApi, dashboardApi, IS_DEMO_MODE } from '@/api/client';
import { Button } from '@/components/ui/Button';
import { loginSchema, registerSchema } from '@/lib/schemas';
import { authStorage } from '@/lib/storage';
import type { DashboardStats, User } from '@/lib/types';

interface LandingAuthProps {
  onAuthenticated: (user: User) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

export function LandingAuth({ onAuthenticated, theme, onToggleTheme }: LandingAuthProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('admin@robo.com');
  const [password, setPassword] = useState(IS_DEMO_MODE ? 'Admin@123' : '');
  const [submitting, setSubmitting] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<DashboardStats | null>(null);

  useEffect(() => {
    dashboardApi.getStats().then(setStats).catch(() => {});
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'register') {
      const check = registerSchema.safeParse({ name, email, password });
      if (!check.success) {
        setError(check.error.issues[0]?.message ?? 'Invalid registration details');
        return;
      }
      setSubmitting(true);
      try {
        await authApi.register(check.data.name, check.data.email, check.data.password);
        toast.success('Account registered! Signing you in...');
        const session = await authApi.login(check.data.email, check.data.password);
        authStorage.setSession(session.token, session.user);
        onAuthenticated(session.user);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Registration failed';
        setError(msg);
        toast.error(msg);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const check = loginSchema.safeParse({ email, password });
    if (!check.success) {
      setError(check.error.issues[0]?.message ?? 'Invalid login credentials');
      return;
    }

    setSubmitting(true);
    try {
      const session = await authApi.login(check.data.email, check.data.password);
      authStorage.setSession(session.token, session.user);
      toast.success(`Welcome back, ${session.user.name}`);
      onAuthenticated(session.user);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Login failed';
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSeedAdmin = async () => {
    setSeeding(true);
    try {
      const res = await authApi.seedDefaultAdmin();
      setEmail('admin@robo.com');
      setPassword('Admin@123');
      toast.info(res.message);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not seed admin');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Subtle Ambient Background */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 -left-40 h-96 w-96 rounded-full bg-blue-500/15 blur-3xl" />
        <div className="absolute right-0 bottom-0 h-96 w-96 rounded-full bg-indigo-500/15 blur-3xl" />
      </div>

      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col justify-between px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-600/25">
              <Bot className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight">RoboTask Hub</span>
            {IS_DEMO_MODE && (
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                Live Demo
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle theme"
            className="rounded-xl border border-slate-200 bg-white/80 p-2.5 text-slate-600 backdrop-blur hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </header>

        <div className="my-10 grid items-center gap-10 lg:grid-cols-12">
          {/* Left Hero */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="space-y-6 lg:col-span-7"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-500/25 bg-blue-500/10 px-3.5 py-1 text-xs font-semibold text-blue-700 dark:text-blue-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Robotics & Workflow Automation Hub
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
              Ship repeatable tasks & SOPs{' '}
              <span className="bg-gradient-to-r from-blue-600 to-indigo-500 bg-clip-text text-transparent">
                without friction.
              </span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-400">
              Organize tasks on an interactive Kanban board, capture step-by-step instructions with
              reference photos, work offline with auto-saved drafts, and export task-wise or
              complete SOP PDFs in one click.
            </p>

            <div className="grid max-w-lg grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: 'Tasks', value: stats?.total_tasks ?? '—' },
                { label: 'Creators', value: stats?.total_creators ?? '—' },
                { label: 'Steps', value: stats?.total_steps ?? '—' },
                { label: 'Published', value: stats?.published ?? '—' },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-2xl border border-slate-200/80 bg-white/80 p-3.5 shadow-xs backdrop-blur dark:border-slate-800 dark:bg-slate-900/70"
                >
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {kpi.label}
                  </p>
                  <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                    {kpi.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-4 pt-1 text-sm text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Layers className="h-4 w-4 text-blue-500" />
                Drag-and-drop Kanban
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FileDown className="h-4 w-4 text-emerald-500" />
                Instant Task SOP PDFs
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-indigo-500" />
                Offline Sync & Drafts
              </span>
            </div>
          </motion.div>

          {/* Right Auth Card */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.08 }}
            className="lg:col-span-5"
          >
            <div className="rounded-3xl border border-slate-200 bg-white/95 p-7 shadow-xl shadow-slate-900/5 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
              <div className="mb-6 flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                    {mode === 'login' ? 'Sign in to workspace' : 'Create admin account'}
                  </h2>
                  <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                    {mode === 'login'
                      ? 'Access your dashboard, tasks, and SOP exports'
                      : 'Register a new administrator profile'}
                  </p>
                </div>
              </div>

              <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className={`rounded-lg py-1.5 text-sm font-medium transition cursor-pointer ${
                    mode === 'login'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                  }}
                  className={`rounded-lg py-1.5 text-sm font-medium transition cursor-pointer ${
                    mode === 'register'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Register
                </button>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-700 dark:text-rose-300"
                >
                  {error}
                </div>
              )}

              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
                {mode === 'register' && (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Alex Mercer"
                      required
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@robo.com"
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Password
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>

                <Button type="submit" loading={submitting} className="w-full py-2.5">
                  {submitting
                    ? 'Signing in...'
                    : mode === 'login'
                      ? 'Enter Dashboard'
                      : 'Create Account'}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </form>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <span>
                  Default: <strong className="text-slate-700 dark:text-slate-200">admin@robo.com</strong> /{' '}
                  <strong className="text-slate-700 dark:text-slate-200">Admin@123</strong>
                </span>
                <button
                  type="button"
                  disabled={seeding}
                  onClick={() => void handleSeedAdmin()}
                  className="font-semibold text-blue-600 hover:underline dark:text-blue-400 cursor-pointer"
                >
                  {seeding ? 'Seeding...' : 'Seed / Fill Default'}
                </button>
              </div>
            </div>
          </motion.div>
        </div>

        <footer className="text-center text-xs text-slate-500 dark:text-slate-500">
          RoboTask Hub — Task Knowledge, Workflow Steps & Automation Platform
        </footer>
      </div>
    </div>
  );
}
