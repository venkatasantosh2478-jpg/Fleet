import React from 'react';
import { Loader2 } from 'lucide-react';

type BadgeTone = 'blue' | 'emerald' | 'amber' | 'rose' | 'neutral';

const TONE_MAP: Record<BadgeTone, string> = {
  blue: 'bg-[#3B82F6]/10 text-[#2563EB] border-[#3B82F6]/25 dark:bg-[#3B82F6]/15 dark:text-[#60A5FA] dark:border-[#3B82F6]/30',
  emerald: 'bg-[#10B981]/10 text-[#059669] border-[#10B981]/25 dark:bg-[#10B981]/15 dark:text-[#34D399] dark:border-[#10B981]/30',
  amber: 'bg-[#F59E0B]/10 text-[#D97706] border-[#F59E0B]/25 dark:bg-[#F59E0B]/15 dark:text-[#FBBF24] dark:border-[#F59E0B]/30',
  rose: 'bg-[#EF4444]/10 text-[#DC2626] border-[#EF4444]/25 dark:bg-[#EF4444]/15 dark:text-[#F87171] dark:border-[#EF4444]/30',
  neutral: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-zinc-800/80 dark:text-zinc-300 dark:border-zinc-700',
};

export const StatusBadge: React.FC<{
  tone?: BadgeTone;
  dot?: boolean;
  children: React.ReactNode;
  className?: string;
}> = ({ tone = 'neutral', dot = false, children, className = '' }) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight whitespace-nowrap ${TONE_MAP[tone]} ${className}`}
  >
    {dot && (
      <span
        className={`h-1.5 w-1.5 rounded-full shrink-0 ${
          tone === 'emerald'
            ? 'bg-[#10B981]'
            : tone === 'amber'
            ? 'bg-[#F59E0B]'
            : tone === 'rose'
            ? 'bg-[#EF4444]'
            : tone === 'blue'
            ? 'bg-[#3B82F6]'
            : 'bg-slate-400'
        }`}
      />
    )}
    {children}
  </span>
);

export const KpiCard: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string;
  hint?: string;
  delta?: string;
  deltaTone?: BadgeTone;
  accent?: 'blue' | 'emerald' | 'amber' | 'rose';
}> = ({ icon, label, value, hint, delta, deltaTone = 'emerald', accent = 'blue' }) => {
  const iconBg = {
    blue: 'bg-[#3B82F6]/10 text-[#3B82F6]',
    emerald: 'bg-[#10B981]/10 text-[#10B981]',
    amber: 'bg-[#F59E0B]/10 text-[#F59E0B]',
    rose: 'bg-[#EF4444]/10 text-[#EF4444]',
  }[accent];

  return (
    <div className="fm-card-interactive p-4 sm:p-5 flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA]">{label}</span>
        <span className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${iconBg}`}>
          {icon}
        </span>
      </div>
      <div>
        <div className="flex items-baseline gap-2 flex-wrap">
          <span className="text-2xl sm:text-[26px] font-bold tracking-tight tabular-nums font-mono text-[#0F172A] dark:text-[#FAFAFA]">
            {value}
          </span>
          {delta && <StatusBadge tone={deltaTone}>{delta}</StatusBadge>}
        </div>
        {hint && (
          <p className="mt-1 text-xs text-[#64748B] dark:text-[#A1A1AA] tabular-nums">{hint}</p>
        )}
      </div>
    </div>
  );
};

export const ProgressBar: React.FC<{
  value: number;
  tone?: 'blue' | 'emerald' | 'amber' | 'rose';
  className?: string;
}> = ({ value, tone = 'blue', className = '' }) => {
  const clamped = Math.max(0, Math.min(100, value));
  const fill = {
    blue: 'bg-[#3B82F6]',
    emerald: 'bg-[#10B981]',
    amber: 'bg-[#F59E0B]',
    rose: 'bg-[#EF4444]',
  }[tone];

  return (
    <div className={`h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-zinc-800 ${className}`}>
      <div
        className={`h-full rounded-full transition-all duration-300 ${fill}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
};

export const Spinner: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <Loader2 className={`animate-spin ${className}`} aria-hidden />
);

export const SkeletonCard: React.FC<{ lines?: number }> = ({ lines = 3 }) => (
  <div className="fm-card p-5 space-y-3 animate-pulse">
    <div className="h-3 w-28 rounded bg-slate-200 dark:bg-zinc-800" />
    <div className="h-7 w-24 rounded bg-slate-200 dark:bg-zinc-800" />
    {Array.from({ length: Math.max(0, lines - 2) }, (_, i) => (
      <div key={i} className="h-2.5 w-40 rounded bg-slate-100 dark:bg-zinc-800/70" />
    ))}
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="fm-card flex flex-col items-center justify-center px-6 py-12 text-center">
    {/* Minimal crisp geometric route illustration */}
    <svg
      viewBox="0 0 180 86"
      className="mb-4 h-20 w-40 text-slate-300 dark:text-zinc-700"
      fill="none"
      aria-hidden
    >
      <path
        d="M18 64 C 48 64, 54 24, 90 24 C 126 24, 132 58, 162 58"
        stroke="currentColor"
        strokeWidth="2"
        strokeDasharray="5 5"
      />
      <circle cx="18" cy="64" r="6" className="fill-[#3B82F6]/20 stroke-[#3B82F6]" strokeWidth="2" />
      <circle cx="90" cy="24" r="6" className="fill-[#10B981]/20 stroke-[#10B981]" strokeWidth="2" />
      <circle cx="162" cy="58" r="6" className="fill-[#F59E0B]/20 stroke-[#F59E0B]" strokeWidth="2" />
      <rect x="74" y="54" width="32" height="16" rx="4" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="82" cy="70" r="3" fill="currentColor" />
      <circle cx="98" cy="70" r="3" fill="currentColor" />
    </svg>
    <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#FAFAFA]">{title}</h3>
    <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#64748B] dark:text-[#A1A1AA]">
      {description}
    </p>
    {action && <div className="mt-5">{action}</div>}
  </div>
);
