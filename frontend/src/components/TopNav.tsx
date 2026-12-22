import React from 'react';
import { Download, LogOut, Play, ShieldCheck } from 'lucide-react';
import type { AuthUser } from '../context/AuthContext';
import { ThemeToggle } from '../context/ThemeContext';
import { Logo } from './Logo';
import type { NavItem } from './Sidebar';
import { Spinner, StatusBadge } from './StatusBadges';

interface Props {
  user: AuthUser;
  pageTitle: string;
  clock: string;
  backendOnline: boolean;
  validationPassed?: boolean | null;
  loading: boolean;
  hasLatest: boolean;
  navItems: NavItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  onExportCsv: () => void;
  onPlanRoutes: () => void;
  onSignOut: () => void;
}

export const TopNav: React.FC<Props> = ({
  user,
  pageTitle,
  clock,
  backendOnline,
  validationPassed,
  loading,
  hasLatest,
  navItems,
  activeTab,
  onSelectTab,
  onExportCsv,
  onPlanRoutes,
  onSignOut,
}) => (
  <>
    <header className="sticky top-0 z-20 h-16 border-b border-[#E2E8F0] bg-white/90 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3 dark:border-[#27272A] dark:bg-[#09090B]/90 no-print">
      <div className="flex items-center gap-3 min-w-0">
        <div className="md:hidden shrink-0">
          <Logo size="sm" />
        </div>
        <h1 className="hidden md:block text-base font-bold tracking-tight text-[#0F172A] dark:text-[#FAFAFA] truncate">
          {pageTitle}
        </h1>
        <StatusBadge tone={backendOnline ? 'emerald' : 'rose'} dot className="hidden sm:inline-flex font-mono text-[10px]">
          {backendOnline ? `LIVE · ${clock}` : 'OFFLINE'}
        </StatusBadge>
        {user.role === 'admin' && validationPassed !== null && validationPassed !== undefined && (
          <StatusBadge tone={validationPassed ? 'emerald' : 'amber'} className="hidden lg:inline-flex">
            <ShieldCheck className="h-3.5 w-3.5" />
            {validationPassed ? 'Constraints Passed' : 'Review Warnings'}
          </StatusBadge>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {user.role === 'admin' && hasLatest && (
          <button type="button" onClick={onExportCsv} className="fm-btn-secondary hidden sm:inline-flex">
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        )}
        {user.role === 'admin' && (
          <button
            type="button"
            onClick={onPlanRoutes}
            disabled={loading}
            className="fm-btn-primary !py-2 !px-3.5 !text-xs"
          >
            {loading ? <Spinner className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 fill-current" />}
            <span>{loading ? 'Solving...' : 'Plan Routes'}</span>
          </button>
        )}
        <ThemeToggle />
        <button
          type="button"
          onClick={onSignOut}
          aria-label="Sign out"
          className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#EF4444]/25 bg-[#EF4444]/10 text-[#DC2626] dark:text-[#F87171]"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </header>

    {/* Clean horizontal mobile tab bar */}
    <div className="md:hidden flex overflow-x-auto gap-1.5 px-3 py-2 border-b border-[#E2E8F0] bg-white dark:border-[#27272A] dark:bg-[#111114] no-print">
      {navItems.map((n) => {
        const active = n.id === activeTab;
        return (
          <button
            key={n.id}
            type="button"
            onClick={() => onSelectTab(n.id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
              active
                ? 'bg-[#3B82F6] text-white'
                : 'bg-slate-100 text-[#64748B] dark:bg-zinc-800 dark:text-[#A1A1AA]'
            }`}
          >
            {n.icon}
            <span>{n.label}</span>
          </button>
        );
      })}
    </div>
  </>
);
