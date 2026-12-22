import React from 'react';
import {
  CheckCircle2,
  MapPin,
  Sparkles,
  Truck,
  Upload,
  Warehouse,
  Wrench,
  XCircle,
  Zap,
} from 'lucide-react';
import { apiDelete, apiPost } from '../api';
import type { Depot, OptimizationResult, Shipment, Vehicle } from '../types';
import { KpiCard, Spinner, StatusBadge } from './StatusBadges';

interface WhatIfProps {
  vehicles: Vehicle[];
  depots: Depot[];
  latest: OptimizationResult | null;
  simResult: OptimizationResult | null;
  simType: 'breakdown' | 'depot_closure' | 'demand_surge' | 'urgent_order';
  simTarget: string;
  surgePct: number;
  loading: boolean;
  onSimType: (v: 'breakdown' | 'depot_closure' | 'demand_surge' | 'urgent_order') => void;
  onSimTarget: (v: string) => void;
  onSurgePct: (v: number) => void;
  onSimulate: () => void;
  onClearSim: () => void;
}

export const WhatIfSolverPanel: React.FC<WhatIfProps> = ({
  vehicles,
  depots,
  latest,
  simResult,
  simType,
  simTarget,
  surgePct,
  loading,
  onSimType,
  onSimTarget,
  onSurgePct,
  onSimulate,
  onClearSim,
}) => {
  const options = [
    { id: 'breakdown', label: 'Truck Breakdown', desc: 'Remove a vehicle & re-assign', icon: <Wrench className="h-4 w-4" /> },
    { id: 'depot_closure', label: 'Hub Closed', desc: 'Re-route from other depots', icon: <Warehouse className="h-4 w-4" /> },
    { id: 'urgent_order', label: 'Urgent Order', desc: 'Insert high-priority stop', icon: <Zap className="h-4 w-4" /> },
    { id: 'demand_surge', label: 'Demand Surge', desc: 'Scale load volume (+%)', icon: <Truck className="h-4 w-4" /> },
  ] as const;

  return (
    <div className="space-y-5">
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {options.map((c) => {
          const active = simType === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onSimType(c.id)}
              className={`fm-card p-4 text-left transition-all ${
                active
                  ? '!border-[#F59E0B] bg-[#F59E0B]/5 dark:bg-[#F59E0B]/10'
                  : 'hover:border-slate-300 dark:hover:border-zinc-700'
              }`}
            >
              <div className={`mb-2 inline-flex h-8 w-8 items-center justify-center rounded-lg ${active ? 'bg-[#F59E0B]/15 text-[#F59E0B]' : 'bg-slate-100 text-[#64748B] dark:bg-zinc-800 dark:text-[#A1A1AA]'}`}>
                {c.icon}
              </div>
              <div className="text-sm font-semibold text-[#0F172A] dark:text-[#FAFAFA]">{c.label}</div>
              <div className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-0.5">{c.desc}</div>
            </button>
          );
        })}
      </div>

      <div className="fm-card p-4 sm:p-5 flex flex-wrap items-center gap-3">
        {simType === 'breakdown' && (
          <select value={simTarget} onChange={(e) => onSimTarget(e.target.value)} className="fm-input !w-auto min-w-[220px]">
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.id} — {v.driver_name}
              </option>
            ))}
          </select>
        )}
        {simType === 'depot_closure' && (
          <select value={simTarget} onChange={(e) => onSimTarget(e.target.value)} className="fm-input !w-auto min-w-[220px]">
            {depots.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        )}
        {simType === 'demand_surge' && (
          <div className="flex items-center gap-2">
            <label htmlFor="surge-pct" className="text-xs font-medium text-[#64748B] dark:text-[#A1A1AA]">
              Surge %
            </label>
            <input
              id="surge-pct"
              type="number"
              value={surgePct}
              onChange={(e) => onSurgePct(Number(e.target.value))}
              className="fm-input !w-24 font-mono tabular-nums"
            />
          </div>
        )}
        <button
          type="button"
          onClick={onSimulate}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg bg-[#F59E0B] px-4 py-2.5 text-xs font-bold text-[#09090B] hover:bg-[#D97706] disabled:opacity-60 transition-colors"
        >
          {loading ? <Spinner className="h-3.5 w-3.5" /> : <Zap className="h-3.5 w-3.5" />}
          {loading ? 'Re-planning...' : 'Run Scenario'}
        </button>
        {simResult && (
          <button type="button" onClick={onClearSim} className="fm-btn-secondary">
            Restore Original
          </button>
        )}
      </div>

      {simResult && (
        <div className="grid sm:grid-cols-3 gap-4">
          <KpiCard
            icon={<MapPin className="h-4 w-4" />}
            label="Updated Distance"
            accent="blue"
            value={`${simResult.optimized.metrics.total_distance_km} km`}
            hint={latest ? `Was ${latest.optimized.metrics.total_distance_km} km` : undefined}
          />
          <KpiCard
            icon={<Sparkles className="h-4 w-4" />}
            label="Updated Cost"
            accent="amber"
            value={`₹${Math.round(simResult.optimized.metrics.total_cost_inr)}`}
            hint={latest ? `Was ₹${Math.round(latest.optimized.metrics.total_cost_inr)}` : undefined}
          />
          <KpiCard
            icon={
              simResult.optimized.validation.passed ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <XCircle className="h-4 w-4" />
              )
            }
            label="Unassigned Orders"
            accent={simResult.optimized.metrics.unassigned_count === 0 ? 'emerald' : 'rose'}
            value={`${simResult.optimized.metrics.unassigned_count}`}
            hint={simResult.optimized.validation.passed ? 'Constraints passed' : 'Review constraints'}
          />
        </div>
      )}
    </div>
  );
};

interface FleetDataProps {
  depots: Depot[];
  vehicles: Vehicle[];
  shipments: Shipment[];
  dataView: 'orders' | 'trucks' | 'hubs';
  csvReport: { imported: number; errors: string[] } | null;
  newShip: { id: string; customer_name: string; area: string; lat: number; lon: number; weight_kg: number; volume_m3: number; priority: string };
  onDataView: (v: 'orders' | 'trucks' | 'hubs') => void;
  onUploadOrders: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onNewShipChange: (next: FleetDataProps['newShip']) => void;
  onAddOrder: (e: React.FormEvent) => void;
  onRefresh: () => Promise<void>;
}

export const FleetDataPanel: React.FC<FleetDataProps> = ({
  depots,
  vehicles,
  shipments,
  dataView,
  csvReport,
  newShip,
  onDataView,
  onUploadOrders,
  onNewShipChange,
  onAddOrder,
  onRefresh,
}) => (
  <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-white p-1 dark:border-[#27272A] dark:bg-[#111114]">
        {(['orders', 'trucks', 'hubs'] as const).map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => onDataView(v)}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors ${
              dataView === v
                ? 'bg-[#3B82F6] text-white'
                : 'text-[#64748B] hover:text-[#0F172A] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]'
            }`}
          >
            {v}
          </button>
        ))}
      </div>

      {dataView === 'orders' && (
        <label className="fm-btn-secondary cursor-pointer">
          <Upload className="h-3.5 w-3.5 text-[#3B82F6]" />
          <span>Upload CSV / Excel</span>
          <input type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={onUploadOrders} />
        </label>
      )}
    </div>

    {csvReport && dataView === 'orders' && (
      <div className="rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 px-4 py-2.5 text-xs font-medium text-[#059669] dark:text-[#34D399]">
        Imported {csvReport.imported} orders successfully.
      </div>
    )}

    {dataView === 'orders' && (
      <form onSubmit={onAddOrder} className="fm-card p-4 grid sm:grid-cols-5 gap-2.5">
        <input
          value={newShip.customer_name}
          onChange={(e) => onNewShipChange({ ...newShip, customer_name: e.target.value })}
          placeholder="Customer / Shop name"
          className="fm-input !py-2 !text-xs"
        />
        <input
          value={newShip.area}
          onChange={(e) => onNewShipChange({ ...newShip, area: e.target.value })}
          placeholder="Area"
          className="fm-input !py-2 !text-xs"
        />
        <input
          type="number"
          value={newShip.weight_kg}
          onChange={(e) => onNewShipChange({ ...newShip, weight_kg: Number(e.target.value) })}
          placeholder="Weight (kg)"
          className="fm-input !py-2 !text-xs font-mono tabular-nums"
        />
        <select
          value={newShip.priority}
          onChange={(e) => onNewShipChange({ ...newShip, priority: e.target.value })}
          className="fm-input !py-2 !text-xs"
        >
          <option>High</option>
          <option>Critical</option>
          <option>Normal</option>
          <option>Low</option>
        </select>
        <button type="submit" className="fm-btn-primary !py-2 !text-xs">
          + Add Order
        </button>
      </form>
    )}

    <div className="fm-card overflow-x-auto">
      {dataView === 'orders' && (
        <table className="w-full text-xs text-left">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#A1A1AA]">
            <tr>
              <th className="px-4 py-3 font-semibold">Shop</th>
              <th className="px-4 py-3 font-semibold">Area</th>
              <th className="px-4 py-3 font-semibold">Weight</th>
              <th className="px-4 py-3 font-semibold">Priority</th>
              <th className="px-4 py-3 font-semibold">Lock</th>
              <th className="px-4 py-3 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#27272A]">
            {shipments.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-zinc-900/50 transition-colors">
                <td className="px-4 py-3 font-semibold text-[#0F172A] dark:text-[#FAFAFA]">{s.customer_name}</td>
                <td className="px-4 py-3 text-[#64748B] dark:text-[#A1A1AA]">{s.area}</td>
                <td className="px-4 py-3 font-mono tabular-nums">{s.weight_kg} kg</td>
                <td className="px-4 py-3">
                  <StatusBadge tone={s.priority === 'Critical' ? 'rose' : s.priority === 'High' ? 'amber' : 'neutral'}>
                    {s.priority}
                  </StatusBadge>
                </td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={async () => {
                      await apiPost(`/api/shipments/${s.id}/lock`);
                      await onRefresh();
                    }}
                    className="transition-opacity hover:opacity-80"
                  >
                    <StatusBadge tone={s.locked ? 'amber' : 'neutral'}>
                      {s.locked ? 'Locked' : 'Free'}
                    </StatusBadge>
                  </button>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={async () => {
                      await apiDelete(`/api/shipments/${s.id}`);
                      await onRefresh();
                    }}
                    className="font-semibold text-[#EF4444] hover:underline"
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {dataView === 'trucks' && (
        <table className="w-full text-xs text-left">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#A1A1AA]">
            <tr>
              <th className="px-4 py-3 font-semibold">Vehicle</th>
              <th className="px-4 py-3 font-semibold">Driver</th>
              <th className="px-4 py-3 font-semibold">Capacity</th>
              <th className="px-4 py-3 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#27272A]">
            {vehicles.map((v) => (
              <tr key={v.id} className="hover:bg-slate-50/70 dark:hover:bg-zinc-900/50 transition-colors">
                <td className="px-4 py-3 font-semibold text-[#0F172A] dark:text-[#FAFAFA]">
                  <span className="font-mono">{v.id}</span> · {v.category}
                </td>
                <td className="px-4 py-3 text-[#64748B] dark:text-[#A1A1AA]">{v.driver_name}</td>
                <td className="px-4 py-3 font-mono tabular-nums">{v.weight_capacity_kg} kg</td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={async () => {
                      await apiPost('/api/vehicles', { ...v, available: !v.available });
                      await onRefresh();
                    }}
                  >
                    <StatusBadge tone={v.available ? 'emerald' : 'rose'} dot>
                      {v.available ? 'Ready' : 'Off Duty'}
                    </StatusBadge>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {dataView === 'hubs' && (
        <table className="w-full text-xs text-left">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#A1A1AA]">
            <tr>
              <th className="px-4 py-3 font-semibold">Depot</th>
              <th className="px-4 py-3 font-semibold">Area</th>
              <th className="px-4 py-3 font-semibold">Stock</th>
              <th className="px-4 py-3 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#27272A]">
            {depots.map((d) => (
              <tr key={d.id} className="hover:bg-slate-50/70 dark:hover:bg-zinc-900/50 transition-colors">
                <td className="px-4 py-3 font-semibold text-[#0F172A] dark:text-[#FAFAFA]">{d.name}</td>
                <td className="px-4 py-3 text-[#64748B] dark:text-[#A1A1AA]">{d.area}</td>
                <td className="px-4 py-3 font-mono tabular-nums">{(d.stock_kg ?? 25000).toLocaleString()} kg</td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={async () => {
                      await apiPost('/api/depots', { ...d, active: !d.active });
                      await onRefresh();
                    }}
                  >
                    <StatusBadge tone={d.active ? 'emerald' : 'rose'} dot>
                      {d.active ? 'Open' : 'Closed'}
                    </StatusBadge>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  </div>
);
