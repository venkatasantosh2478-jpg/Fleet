import React, { useState } from 'react';
import { AlertCircle, Eye, EyeOff, ArrowRight } from 'lucide-react';
import { DEMO_ROLE_PRESETS, useAuth } from '../context/AuthContext';
import { ThemeToggle } from '../context/ThemeContext';
import { Logo } from './Logo';
import { Spinner } from './StatusBadges';

interface Props {
  hubsCount: number;
  trucksCount: number;
  ordersCount: number;
  onSignedIn?: (message: string) => void;
}

export const LoginScreen: React.FC<Props> = ({ hubsCount, trucksCount, ordersCount, onSignedIn }) => {
  const { signIn, signInAsRole } = useAuth();
  const [email, setEmail] = useState('demo@fleetmind.io');
  const [password, setPassword] = useState('fleet123');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Enter both your email address and password.');
      return;
    }
    setSubmitting(true);
    setError('');
    const user = await signIn(email, password);
    setSubmitting(false);
    if (!user) {
      setError('Invalid credentials. Use demo@fleetmind.io / fleet123 or select a role below.');
      return;
    }
    onSignedIn?.(`Signed in as ${user.name} (${user.badge})`);
  };

  return (
    <div className="relative min-h-screen w-full flex flex-col justify-between bg-[#F8FAFC] text-[#0F172A] dark:bg-[#09090B] dark:text-[#FAFAFA] transition-colors overflow-x-hidden">
      {/* Subtle static theme-aware geometric route-line SVG background pattern */}
      <svg
        aria-hidden
        className="pointer-events-none fixed inset-0 h-full w-full opacity-[0.45] dark:opacity-[0.22]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id="fm-route-grid" width="120" height="120" patternUnits="userSpaceOnUse">
            <path
              d="M0 60 H120 M60 0 V120"
              className="stroke-slate-200 dark:stroke-zinc-800"
              strokeWidth="0.75"
              fill="none"
            />
            <path
              d="M0 90 C 30 90, 30 30, 60 30 C 90 30, 90 90, 120 90"
              className="stroke-[#3B82F6]/30 dark:stroke-[#3B82F6]/35"
              strokeWidth="1"
              strokeDasharray="4 6"
              fill="none"
            />
            <circle cx="60" cy="30" r="2.2" className="fill-[#3B82F6]/50" />
            <circle cx="0" cy="90" r="1.8" className="fill-[#10B981]/50" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#fm-route-grid)" />
      </svg>

      {/* Top minimal bar with Theme toggle */}
      <header className="relative z-10 flex items-center justify-between px-6 py-3.5 max-w-6xl w-full mx-auto">
        <Logo size="md" showSubtitle subtitle="Operations Console" />
        <ThemeToggle />
      </header>

      {/* Centered minimal Login Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-3">
        <div className="w-full max-w-[412px] space-y-3 animate-view">
          <div className="fm-card p-5 sm:p-6 shadow-sm">
            <div className="mb-4">
              <div className="mb-3">
                <Logo size="md" />
              </div>
              <h1 className="text-xl font-bold tracking-tight text-[#0F172A] dark:text-[#FAFAFA]">
                Sign in to FleetMind
              </h1>
              <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#A1A1AA]">
                Plan optimal routes, monitor convoys, and dispatch teams.
              </p>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-3">
              <div>
                <label htmlFor="login-email" className="fm-label">
                  Email address
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="demo@fleetmind.io"
                  className="fm-input"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="fm-label">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPw ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="Enter password"
                    className="fm-input pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-md text-[#64748B] hover:text-[#0F172A] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]"
                  >
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-2.5 text-xs font-medium text-[#DC2626] dark:text-[#FCA5A5]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button type="submit" disabled={submitting} className="fm-btn-primary w-full">
                {submitting ? (
                  <>
                    <Spinner className="h-4 w-4" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Sign in</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            {/* Compact demo credentials bar */}
            <div className="mt-4 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 flex items-center justify-between gap-2 dark:border-[#27272A] dark:bg-[#09090B]">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#A1A1AA]">
                  Demo login
                </p>
                <p className="font-mono text-xs text-[#0F172A] dark:text-[#FAFAFA] truncate">
                  demo@fleetmind.io / fleet123
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEmail('demo@fleetmind.io');
                  setPassword('fleet123');
                  setError('');
                }}
                className="shrink-0 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#3B82F6] hover:bg-slate-50 dark:border-[#27272A] dark:bg-[#111114] dark:hover:bg-zinc-800"
              >
                Use
              </button>
            </div>

            {/* Subtle 1-click role switcher preserving all 4 backend views */}
            <div className="mt-4 pt-3.5 border-t border-[#E2E8F0] dark:border-[#27272A]">
              <p className="text-[11px] font-medium text-[#64748B] dark:text-[#A1A1AA] mb-2.5">
                Quick role access
              </p>
              <div className="grid grid-cols-2 gap-2">
                {DEMO_ROLE_PRESETS.map((acct) => (
                  <button
                    key={acct.role}
                    type="button"
                    onClick={() => {
                      signInAsRole({
                        role: acct.role,
                        name: acct.name,
                        email: acct.email,
                        badge: acct.badge,
                        vehicleId: acct.vehicleId,
                      });
                      onSignedIn?.(`Signed in as ${acct.badge} (${acct.name})`);
                    }}
                    className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-left transition-colors hover:border-[#3B82F6] hover:bg-slate-50 dark:border-[#27272A] dark:bg-[#09090B] dark:hover:border-[#3B82F6] dark:hover:bg-zinc-900"
                  >
                    <div className="text-[11px] font-bold text-[#0F172A] dark:text-[#FAFAFA]">
                      {acct.badge}
                    </div>
                    <div className="text-[10px] text-[#64748B] dark:text-[#A1A1AA] truncate">
                      {acct.name}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Live fleet snapshot strip */}
          <div className="grid grid-cols-3 gap-2 text-center font-mono">
            <div className="fm-card py-2.5 px-2">
              <div className="text-sm font-bold tabular-nums text-[#0F172A] dark:text-[#FAFAFA]">{hubsCount}</div>
              <div className="text-[10px] font-sans text-[#64748B] dark:text-[#A1A1AA]">Depots</div>
            </div>
            <div className="fm-card py-2.5 px-2">
              <div className="text-sm font-bold tabular-nums text-[#0F172A] dark:text-[#FAFAFA]">{trucksCount}</div>
              <div className="text-[10px] font-sans text-[#64748B] dark:text-[#A1A1AA]">Vehicles</div>
            </div>
            <div className="fm-card py-2.5 px-2">
              <div className="text-sm font-bold tabular-nums text-[#0F172A] dark:text-[#FAFAFA]">{ordersCount}</div>
              <div className="text-[10px] font-sans text-[#64748B] dark:text-[#A1A1AA]">Orders</div>
            </div>
          </div>
        </div>
      </main>

      <footer className="relative z-10 py-4 text-center text-[11px] text-[#64748B] dark:text-[#A1A1AA]">
        FleetMind Logistics Platform · Demo auth abstracted via AuthContext
      </footer>
    </div>
  );
};
