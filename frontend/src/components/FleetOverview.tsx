import React from 'react';
import {
  CheckCircle2,
  MapPin,
  MessageCircle,
  Play,
  Sparkles,
  Truck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTheme } from '../context/ThemeContext';
import type { Depot, OptimizationResult, Shipment, Vehicle } from '../types';
import { EmptyState, KpiCard, ProgressBar, Spinner, StatusBadge } from './StatusBadges';

interface Props {
  depots: Depot[];
  vehicles: Vehicle[];
  shipments: Shipment[];
  activePlan: OptimizationResult | null;
  deliveredCount: number;
  loading: boolean;
  copilotQ: string;
  copilotLog: { q: string; a: string }[];
  onCopilotQChange: (v: string) => void;
  onAsk: (q: string) => void;
  onPlanRoutes: () => void;
  onNavigateTab: (tab: 'map' | 'drivers') => void;
}

export const FleetOverview: React.FC<Props> = ({
  depots,
  vehicles,
  shipments,
  activePlan,
  deliveredCount,
  loading,
  copilotQ,
  copilotLog,
  onCopilotQChange,
  onAsk,
  onPlanRoutes,
  onNavigateTab,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const chartData = activePlan
    ? [
        {
          name: 'Distance (km)',
          'Old Plan': activePlan.baseline.metrics.total_distance_km,
          'Smart Plan': activePlan.optimized.metrics.total_distance_km,
        },
        {
          name: 'Trucks Used',
          'Old Plan': activePlan.baseline.metrics.vehicles_deployed,
          'Smart Plan': activePlan.optimized.metrics.vehicles_deployed,
        },
        {
          name: 'Fullness %',
          'Old Plan': activePlan.baseline.metrics.weight_utilization_pct,
          'Smart Plan': activePlan.optimized.metrics.weight_utilization_pct,
        },
      ]
    : [];

  const gridColor = isDark ? '#27272A' : '#E2E8F0';
  const axisColor = isDark ? '#A1A1AA' : '#64748B';
  const tooltipBg = isDark ? '#18181B' : '#FFFFFF';
  const tooltipBorder = isDark ? '#27272A' : '#E2E8F0';

  const activeDepots = depots.filter((d) => d.active).length;
  const availableVehicles = vehicles.filter((v) => v.available).length;
  const progressPct = shipments.length ? (deliveredCount / shipments.length) * 100 : 0;

  return (
    <div className="space-y-6">
      {/* Clean Overview Banner */}
      <div className="fm-card p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <StatusBadge tone="blue" dot>
              Operations Overview
            </StatusBadge>
            {activePlan && (
              <StatusBadge tone="emerald">
                {activePlan.comparison.pct_dist_saved}% shorter
              </StatusBadge>
            )}
          </div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A] dark:text-[#FAFAFA]">
            {activePlan
              ? `${activePlan.optimized.metrics.served_count} of ${shipments.length} orders routed across ${activePlan.optimized.metrics.vehicles_deployed} trucks`
              : `${shipments.length} orders queued across ${activeDepots} active depots`}
          </h2>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#A1A1AA]">
            {deliveredCount > 0
              ? `Live driver progress: ${deliveredCount} stop(s) marked delivered.`
              : 'Run the route solver to assign optimal multi-depot vehicle schedules and generate driver sheets.'}
          </p>
          {shipments.length > 0 && deliveredCount > 0 && (
            <div className="pt-2 max-w-xs flex items-center gap-3">
              <ProgressBar value={progressPct} tone="emerald" />
              <span className="font-mono text-[11px] tabular-nums text-[#64748B] dark:text-[#A1A1AA]">
                {Math.round(progressPct)}%
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          <button type="button" onClick={() => onNavigateTab('map')} className="fm-btn-secondary">
            <MapPin className="h-3.5 w-3.5 text-[#3B82F6]" />
            <span>Open Map</span>
          </button>
          <button type="button" onClick={() => onNavigateTab('drivers')} className="fm-btn-primary !py-2 !px-3.5 !text-xs">
            <MessageCircle className="h-3.5 w-3.5" />
            <span>Driver Sheets</span>
          </button>
        </div>
      </div>

      {/* 4 Crisp KPI Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <KpiCard
          icon={<Truck className="h-4 w-4" />}
          label="Trucks Deployed"
          accent="blue"
          value={
            activePlan
              ? `${activePlan.optimized.metrics.vehicles_deployed}`
              : `${availableVehicles}`
          }
          delta={
            activePlan && activePlan.comparison.vehicles_saved > 0
              ? `-${activePlan.comparison.vehicles_saved}`
              : undefined
          }
          deltaTone="emerald"
          hint={
            activePlan
              ? `Baseline: ${activePlan.baseline.metrics.vehicles_deployed} trucks`
              : 'Available now'
          }
        />
        <KpiCard
          icon={<MapPin className="h-4 w-4" />}
          label="Total Distance"
          accent="emerald"
          value={activePlan ? `${activePlan.optimized.metrics.total_distance_km} km` : '—'}
          delta={activePlan ? `-${activePlan.comparison.pct_dist_saved}%` : undefined}
          deltaTone="emerald"
          hint={activePlan ? `${activePlan.comparison.km_saved} km saved` : 'Awaiting solve'}
        />
        <KpiCard
          icon={<Sparkles className="h-4 w-4" />}
          label="Cost per Delivery"
          accent="amber"
          value={
            activePlan
              ? `₹${Math.round(activePlan.optimized.metrics.cost_per_delivery_inr)}`
              : '—'
          }
          hint={
            activePlan
              ? `Baseline: ₹${Math.round(activePlan.baseline.metrics.cost_per_delivery_inr)}`
              : 'Fuel + vehicle cost'
          }
        />
        <KpiCard
          icon={<CheckCircle2 className="h-4 w-4" />}
          label="Weight Utilization"
          accent="blue"
          value={
            activePlan ? `${activePlan.optimized.metrics.weight_utilization_pct}%` : '—'
          }
          hint={
            activePlan
              ? `Baseline: ${activePlan.baseline.metrics.weight_utilization_pct}%`
              : 'Fleet fullness'
          }
        />
      </div>

      {/* Charts + Quick Help OR helpful EmptyState */}
      {activePlan ? (
        <div className="grid lg:grid-cols-12 gap-4 sm:gap-5">
          <div className="lg:col-span-7 fm-card p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#FAFAFA]">
                  Baseline vs. Optimized Plan
                </h3>
                <p className="text-xs text-[#64748B] dark:text-[#A1A1AA]">
                  Solver status: <span className="font-mono">{activePlan.optimized.solver_status}</span>
                  {' · '}
                  <span className="font-mono tabular-nums">{activePlan.optimized.compute_ms} ms</span>
                </p>
              </div>
              <StatusBadge tone="emerald">
                ₹{Math.round(activePlan.comparison.cost_saved_inr)} saved
              </StatusBadge>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} barGap={6}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="name" stroke={axisColor} fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke={axisColor} fontSize={12} tickLine={false} axisLine={false} />
                  <RechartsTooltip
                    contentStyle={{
                      backgroundColor: tooltipBg,
                      borderColor: tooltipBorder,
                      borderRadius: '10px',
                      fontSize: '12px',
                      color: isDark ? '#FAFAFA' : '#0F172A',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Old Plan" fill={isDark ? '#52525B' : '#94A3B8'} radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Smart Plan" fill="#3B82F6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-5 fm-card p-5 flex flex-col justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#FAFAFA]">
                Fleet Copilot
              </h3>
              <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
                Query savings, utilization, or hub workload.
              </p>
              <div className="flex flex-wrap gap-1.5 mt-3">
                {[
                  { label: 'Total savings?', q: 'How much money did optimization save?' },
                  { label: 'Least full truck?', q: 'Which vehicle is most underutilized?' },
                  { label: 'Busiest hub?', q: 'Which depot has the highest workload?' },
                ].map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => onAsk(item.q)}
                    className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-[11px] font-medium text-[#0F172A] transition-colors hover:border-[#3B82F6] hover:text-[#3B82F6] dark:border-[#27272A] dark:bg-[#09090B] dark:text-zinc-300 dark:hover:border-[#3B82F6] dark:hover:text-[#60A5FA]"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              {copilotLog[0] && (
                <div className="mt-4 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs leading-relaxed text-[#0F172A] dark:border-[#27272A] dark:bg-[#09090B] dark:text-zinc-200">
                  {copilotLog[0].a}
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                onAsk(copilotQ);
              }}
              className="flex gap-2"
            >
              <input
                value={copilotQ}
                onChange={(e) => onCopilotQChange(e.target.value)}
                placeholder="Ask about a shop or vehicle..."
                className="fm-input flex-1 !py-2"
              />
              <button type="submit" className="fm-btn-primary !py-2 !px-4 !text-xs">
                Ask
              </button>
            </form>
          </div>
        </div>
      ) : (
        <EmptyState
          title="No optimized route plan yet"
          description="Click Plan Routes to solve multi-depot vehicle assignments, generate stop sequences, and compare against the baseline."
          action={
            <button
              type="button"
              onClick={onPlanRoutes}
              disabled={loading}
              className="fm-btn-primary"
            >
              {loading ? <Spinner className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
              <span>{loading ? 'Solving routes...' : 'Plan Today’s Routes'}</span>
            </button>
          }
        />
      )}
    </div>
  );
};
