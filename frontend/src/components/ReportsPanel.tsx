import React from 'react';
import { MessageCircle, Printer } from 'lucide-react';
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
import type { CostConfig, OptimizationResult } from '../types';
import { EmptyState, StatusBadge } from './StatusBadges';

export const DriverSheetsPanel: React.FC<{
  activePlan: OptimizationResult | null;
  sheetLang: 'te' | 'en';
  onLangChange: (l: 'te' | 'en') => void;
}> = ({ activePlan, sheetLang, onLangChange }) => {
  const sheets = activePlan?.driver_sheets || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#A1A1AA]">
          Share route cards straight to each driver&apos;s WhatsApp with Google Maps stop links.
        </p>
        <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-white p-1 dark:border-[#27272A] dark:bg-[#111114]">
          <button
            type="button"
            onClick={() => onLangChange('te')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold ${
              sheetLang === 'te' ? 'bg-[#3B82F6] text-white' : 'text-[#64748B] dark:text-[#A1A1AA]'
            }`}
          >
            తెలుగు
          </button>
          <button
            type="button"
            onClick={() => onLangChange('en')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold ${
              sheetLang === 'en' ? 'bg-[#3B82F6] text-white' : 'text-[#64748B] dark:text-[#A1A1AA]'
            }`}
          >
            English
          </button>
        </div>
      </div>

      {sheets.length > 0 ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {sheets.map((sh) => (
            <div key={sh.vehicle_id} className="fm-card-interactive p-4 flex flex-col justify-between gap-3">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#0F172A] dark:text-[#FAFAFA]">{sh.driver_name}</span>
                  <StatusBadge tone="blue" className="font-mono">{sh.vehicle_id}</StatusBadge>
                </div>
                <div className="text-xs font-mono tabular-nums text-[#64748B] dark:text-[#A1A1AA]">
                  {sh.stops_count} stops · {sh.distance_km} km · {sh.depot_name}
                </div>
                <pre className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs leading-relaxed text-[#0F172A] whitespace-pre-wrap max-h-56 overflow-y-auto dark:border-[#27272A] dark:bg-[#09090B] dark:text-zinc-200">
                  {sheetLang === 'te' ? sh.telugu_sheet : sh.english_sheet}
                </pre>
              </div>
              <a
                href={sh.whatsapp_url}
                target="_blank"
                rel="noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#10B981] py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#059669]"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Send on WhatsApp
              </a>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No driver sheets generated"
          description="Run Plan Routes first to automatically generate English and Telugu dispatch cards for every active vehicle."
        />
      )}
    </div>
  );
};

export const ReportsPanel: React.FC<{
  config: CostConfig;
  activePlan: OptimizationResult | null;
  onConfigChange: (next: CostConfig) => void;
  onSaveConfig: (e: React.FormEvent) => void;
}> = ({ config, activePlan, onConfigChange, onSaveConfig }) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const utilData = activePlan
    ? activePlan.optimized.routes.map((r) => ({
        truck: r.vehicle_id,
        Weight: r.weight_util_pct,
        Volume: r.volume_util_pct,
      }))
    : [];

  return (
    <div className="space-y-5">
      <form onSubmit={onSaveConfig} className="fm-card p-5 flex flex-wrap items-end gap-4">
        <div>
          <label htmlFor="cfg-fuel" className="fm-label">Fuel Price (₹/L)</label>
          <input
            id="cfg-fuel"
            type="number"
            value={config.fuel_price_per_l}
            onChange={(e) => onConfigChange({ ...config, fuel_price_per_l: Number(e.target.value) })}
            className="fm-input !w-32 font-mono tabular-nums"
          />
        </div>
        <div>
          <label htmlFor="cfg-days" className="fm-label">Operating Days / Mo</label>
          <input
            id="cfg-days"
            type="number"
            value={config.operating_days_per_month}
            onChange={(e) => onConfigChange({ ...config, operating_days_per_month: Number(e.target.value) })}
            className="fm-input !w-32 font-mono tabular-nums"
          />
        </div>
        <button type="submit" className="fm-btn-primary !py-2.5 !px-5 !text-xs">
          Save Config
        </button>
        <button type="button" onClick={() => window.print()} className="fm-btn-secondary ml-auto no-print">
          <Printer className="h-3.5 w-3.5" />
          Print Report
        </button>
      </form>

      {activePlan ? (
        <div className="fm-card p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#FAFAFA]">
              Vehicle Capacity Utilization (%)
            </h3>
            <p className="text-xs text-[#64748B] dark:text-[#A1A1AA]">
              Weight vs. cubic volume across deployed vehicles.
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={utilData} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#27272A' : '#E2E8F0'} vertical={false} />
                <XAxis dataKey="truck" stroke={isDark ? '#A1A1AA' : '#64748B'} fontSize={12} tickLine={false} axisLine={false} />
                <YAxis domain={[0, 100]} stroke={isDark ? '#A1A1AA' : '#64748B'} fontSize={12} tickLine={false} axisLine={false} />
                <RechartsTooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#18181B' : '#FFFFFF',
                    borderColor: isDark ? '#27272A' : '#E2E8F0',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: isDark ? '#FAFAFA' : '#0F172A',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Weight" fill="#3B82F6" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Volume" fill="#10B981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      ) : (
        <EmptyState
          title="No utilization data yet"
          description="Plan routes to visualize weight and volume utilization across your fleet."
        />
      )}
    </div>
  );
};
