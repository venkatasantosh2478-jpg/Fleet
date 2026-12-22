import React from 'react';
import {
  AlertTriangle,
  MessageCircle,
  Navigation,
  Phone,
  Sparkles,
  Truck,
  Warehouse,
  Wrench,
} from 'lucide-react';
import { apiPost } from '../api';
import type { AuthUser } from '../context/AuthContext';
import type { Vehicle, VehicleRoute } from '../types';
import { EmptyState, ProgressBar, StatusBadge } from './StatusBadges';

function fmtTime(minutes: number): string {
  const h = Math.floor(minutes / 60) % 24;
  const m = Math.floor(minutes % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export const DriverRoutePanel: React.FC<{
  driverRoute?: VehicleRoute;
  deliveredIds: string[];
  sheetLang: 'te' | 'en';
  onLangChange: (l: 'te' | 'en') => void;
  onToggleDelivered: (id: string) => void;
}> = ({ driverRoute, deliveredIds, sheetLang, onLangChange, onToggleDelivered }) => {
  const doneCount = driverRoute
    ? deliveredIds.filter((id) => driverRoute.stops.some((s) => s.shipment_id === id)).length
    : 0;
  const totalCount = driverRoute?.stops.length || 0;

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#0F172A] dark:text-[#FAFAFA]">
            {driverRoute
              ? `${driverRoute.vehicle_id} — ${totalCount} Stops Today`
              : 'No route assigned yet'}
          </h2>
          <p className="text-xs text-[#64748B] dark:text-[#A1A1AA] font-mono tabular-nums mt-0.5">
            {driverRoute
              ? `${driverRoute.depot_name} · ${driverRoute.distance_km} km · ${doneCount}/${totalCount} delivered`
              : 'Ask Fleet Owner to run Plan Routes.'}
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-white p-1 dark:border-[#27272A] dark:bg-[#111114]">
          <button
            type="button"
            onClick={() => onLangChange('te')}
            className={`rounded-md px-3 py-1 text-xs font-semibold ${
              sheetLang === 'te' ? 'bg-[#3B82F6] text-white' : 'text-[#64748B] dark:text-[#A1A1AA]'
            }`}
          >
            తెలుగు
          </button>
          <button
            type="button"
            onClick={() => onLangChange('en')}
            className={`rounded-md px-3 py-1 text-xs font-semibold ${
              sheetLang === 'en' ? 'bg-[#3B82F6] text-white' : 'text-[#64748B] dark:text-[#A1A1AA]'
            }`}
          >
            English
          </button>
        </div>
      </div>

      {driverRoute && totalCount > 0 && (
        <div className="flex items-center gap-3">
          <ProgressBar value={(doneCount / totalCount) * 100} tone="emerald" />
          <span className="font-mono text-xs tabular-nums text-[#64748B] dark:text-[#A1A1AA]">
            {Math.round((doneCount / totalCount) * 100)}%
          </span>
        </div>
      )}

      {driverRoute ? (
        <div className="space-y-3">
          {driverRoute.stops.map((st, idx) => {
            const done = deliveredIds.includes(st.shipment_id);
            return (
              <div
                key={st.shipment_id}
                className={`fm-card p-4 flex flex-wrap items-center justify-between gap-3 ${
                  done ? '!border-[#10B981]/40 bg-[#10B981]/5 dark:bg-[#10B981]/10' : ''
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`h-9 w-9 shrink-0 rounded-full flex items-center justify-center font-mono text-xs font-bold ${
                      done
                        ? 'bg-[#10B981] text-white'
                        : 'bg-[#3B82F6]/10 text-[#3B82F6]'
                    }`}
                  >
                    {done ? '✓' : idx + 1}
                  </div>
                  <div className="min-w-0">
                    <div
                      className={`font-semibold text-sm truncate ${
                        done
                          ? 'line-through text-[#059669] dark:text-[#34D399]'
                          : 'text-[#0F172A] dark:text-[#FAFAFA]'
                      }`}
                    >
                      {st.customer_name}
                    </div>
                    <div className="text-xs text-[#64748B] dark:text-[#A1A1AA] font-mono tabular-nums">
                      {st.area} ·{' '}
                      {sheetLang === 'te'
                        ? `బరువు: ${st.weight_kg} kg · ${fmtTime(st.arrival_min)}`
                        : `${st.weight_kg} kg · ETA ${fmtTime(st.arrival_min)}`}
                    </div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <a
                    href={`https://maps.google.com/?q=${st.lat},${st.lon}`}
                    target="_blank"
                    rel="noreferrer"
                    className="fm-btn-secondary !text-[#3B82F6]"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    {sheetLang === 'te' ? 'మ్యాప్' : 'Navigate'}
                  </a>
                  <button
                    type="button"
                    onClick={() => onToggleDelivered(st.shipment_id)}
                    className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                      done
                        ? 'border border-[#E2E8F0] bg-white text-[#64748B] dark:border-[#27272A] dark:bg-zinc-900 dark:text-[#A1A1AA]'
                        : 'bg-[#10B981] text-white hover:bg-[#059669]'
                    }`}
                  >
                    {done
                      ? sheetLang === 'te'
                        ? 'వెనక్కి'
                        : 'Undo'
                      : sheetLang === 'te'
                      ? 'అయింది'
                      : 'Delivered'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          title="No route assigned"
          description="Switch to Admin and run Plan Routes to assign delivery stops to this vehicle."
        />
      )}
    </div>
  );
};

export const AgentsPanel: React.FC<{
  user: AuthUser;
  hubView: 'share' | 'bulk' | 'sos';
  agentsList: any[];
  listings: any[];
  sosMatches: any[];
  sosForm: { breakdown_lat: number; breakdown_lon: number; load_kg: number; location_note: string };
  newAgent: any;
  onHubView: (v: 'share' | 'bulk' | 'sos') => void;
  onSosFormChange: (next: any) => void;
  onSosMatches: (m: any[]) => void;
  onNewAgentChange: (next: any) => void;
  onRefresh: () => Promise<void>;
  notify: (m: string) => void;
}> = ({
  user,
  hubView,
  agentsList,
  listings,
  sosMatches,
  sosForm,
  newAgent,
  onHubView,
  onSosFormChange,
  onSosMatches,
  onNewAgentChange,
  onRefresh,
  notify,
}) => (
  <div className="space-y-5">
    <div className="grid sm:grid-cols-3 gap-3">
      {user.role !== 'driver' && (
        <>
          <button
            type="button"
            onClick={() => onHubView('share')}
            className={`fm-card p-4 text-left ${hubView === 'share' ? '!border-[#F59E0B] bg-[#F59E0B]/5' : ''}`}
          >
            <Truck className="h-5 w-5 text-[#F59E0B] mb-2" />
            <div className="text-sm font-semibold text-[#0F172A] dark:text-[#FAFAFA]">Empty Return Trucks</div>
            <div className="text-xs text-[#64748B] dark:text-[#A1A1AA]">Share spare corridor capacity</div>
          </button>
          <button
            type="button"
            onClick={() => onHubView('bulk')}
            className={`fm-card p-4 text-left ${hubView === 'bulk' ? '!border-[#3B82F6] bg-[#3B82F6]/5' : ''}`}
          >
            <Warehouse className="h-5 w-5 text-[#3B82F6] mb-2" />
            <div className="text-sm font-semibold text-[#0F172A] dark:text-[#FAFAFA]">Bulk Load Requests</div>
            <div className="text-xs text-[#64748B] dark:text-[#A1A1AA]">Hotels, events &amp; catering</div>
          </button>
        </>
      )}
      <button
        type="button"
        onClick={() => onHubView('sos')}
        className={`fm-card p-4 text-left ${
          hubView === 'sos' || user.role === 'driver' ? '!border-[#EF4444] bg-[#EF4444]/5' : ''
        }`}
      >
        <Wrench className="h-5 w-5 text-[#EF4444] mb-2" />
        <div className="text-sm font-semibold text-[#0F172A] dark:text-[#FAFAFA]">Breakdown SOS</div>
        <div className="text-xs text-[#64748B] dark:text-[#A1A1AA]">Find nearest backup truck</div>
      </button>
    </div>

    {user.role !== 'driver' && hubView === 'share' && (
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 grid sm:grid-cols-2 gap-3.5">
          {agentsList.map((a) => {
            const num = String(a.phone || '').replace(/\D/g, '');
            const fullNum = num.length === 10 ? `91${num}` : num;
            return (
              <div key={a.id} className="fm-card-interactive p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-[#0F172A] dark:text-[#FAFAFA]">{a.owner_name}</div>
                    <div className="text-xs text-[#64748B] dark:text-[#A1A1AA]">{a.city} · {a.corridor}</div>
                  </div>
                  <StatusBadge tone={a.status === 'Return Empty' ? 'amber' : 'emerald'}>{a.status}</StatusBadge>
                </div>
                <div className="flex justify-between rounded-lg bg-[#F8FAFC] dark:bg-[#09090B] border border-[#E2E8F0] dark:border-[#27272A] px-3 py-2 text-xs font-mono tabular-nums">
                  <span>{a.available_kg} kg free</span>
                  <span className="text-[#10B981] font-semibold">₹{a.rate_per_km}/km</span>
                </div>
                <div className="flex gap-2">
                  <a href={`tel:${a.phone}`} className="fm-btn-secondary flex-1">
                    <Phone className="h-3.5 w-3.5" /> Call
                  </a>
                  <a
                    href={`https://wa.me/${fullNum}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#10B981] px-3 py-2 text-xs font-semibold text-white hover:bg-[#059669]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                  </a>
                </div>
              </div>
            );
          })}
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newAgent.owner_name.trim() || !newAgent.phone.trim()) return notify('Enter name and phone.');
            await apiPost('/api/marketplace/agents', {
              ...newAgent,
              company_name: newAgent.company_name || newAgent.owner_name,
            });
            onNewAgentChange({ ...newAgent, owner_name: '', phone: '' });
            await onRefresh();
            notify('Truck listed!');
          }}
          className="lg:col-span-4 fm-card p-5 space-y-3 h-fit"
        >
          <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#FAFAFA]">List Your Truck</h3>
          <input value={newAgent.owner_name} onChange={(e) => onNewAgentChange({ ...newAgent, owner_name: e.target.value })} placeholder="Owner Name *" className="fm-input !text-xs" />
          <input value={newAgent.phone} onChange={(e) => onNewAgentChange({ ...newAgent, phone: e.target.value })} placeholder="Phone / WhatsApp *" className="fm-input !text-xs" />
          <input value={newAgent.corridor} onChange={(e) => onNewAgentChange({ ...newAgent, corridor: e.target.value })} placeholder="Corridor (Odisha → Vizag)" className="fm-input !text-xs" />
          <input type="number" value={newAgent.available_kg} onChange={(e) => onNewAgentChange({ ...newAgent, available_kg: Number(e.target.value) })} placeholder="Free kg" className="fm-input !text-xs font-mono tabular-nums" />
          <button type="submit" className="fm-btn-primary w-full !text-xs">Post Truck</button>
        </form>
      </div>
    )}

    {user.role !== 'driver' && hubView === 'bulk' && (
      <div className="space-y-3">
        {listings.map((l) => {
          const num = String(l.phone || '').replace(/\D/g, '');
          const fullNum = num.length === 10 ? `91${num}` : num;
          return (
            <div key={l.id} className="fm-card-interactive p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-[#0F172A] dark:text-[#FAFAFA]">{l.title}</div>
                <div className="text-xs text-[#64748B] dark:text-[#A1A1AA] font-mono tabular-nums mt-0.5">
                  {l.origin_city} → {l.dest_city} · {l.weight_kg} kg ·{' '}
                  <span className="text-[#10B981] font-semibold">₹{l.offered_inr}</span>
                </div>
              </div>
              <div className="flex gap-2">
                <a href={`tel:${l.phone}`} className="fm-btn-secondary">Call</a>
                <a href={`https://wa.me/${fullNum}`} target="_blank" rel="noreferrer" className="rounded-lg bg-[#10B981] px-3.5 py-2 text-xs font-semibold text-white">Accept</a>
                {user.role === 'admin' && l.status !== 'Converted' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await apiPost(`/api/marketplace/listings/${l.id}/convert`);
                      await onRefresh();
                      notify('Added to Today’s Orders!');
                    }}
                    className="fm-btn-primary !py-2 !px-3.5 !text-xs"
                  >
                    + Add to Routes
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    )}

    {(hubView === 'sos' || user.role === 'driver') && (
      <div className="space-y-4">
        <div className="rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 p-4 flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-semibold text-[#DC2626] dark:text-[#FCA5A5] mb-1">
              Breakdown location
            </label>
            <input
              value={sosForm.location_note}
              onChange={(e) => onSosFormChange({ ...sosForm, location_note: e.target.value })}
              className="fm-input !text-xs"
            />
          </div>
          <div className="w-32">
            <label className="block text-xs font-semibold text-[#DC2626] dark:text-[#FCA5A5] mb-1">
              Load (kg)
            </label>
            <input
              type="number"
              value={sosForm.load_kg}
              onChange={(e) => onSosFormChange({ ...sosForm, load_kg: Number(e.target.value) })}
              className="fm-input !text-xs font-mono tabular-nums"
            />
          </div>
          <button
            type="button"
            onClick={async () => {
              const res = await apiPost<{ matches: any[] }>('/api/marketplace/sos', sosForm);
              onSosMatches(res.matches || []);
              notify(`Found ${res.matches?.length || 0} nearby trucks!`);
            }}
            className="rounded-lg bg-[#EF4444] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#DC2626] transition-colors"
          >
            Find Help Now
          </button>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {sosMatches.map((m) => (
            <div
              key={`${m.source}-${m.id}`}
              className={`fm-card p-4 space-y-3 ${m.can_carry_full_load ? '!border-[#10B981]/50' : ''}`}
            >
              <div className="flex justify-between items-center">
                <StatusBadge tone="amber">{m.distance_km} km away</StatusBadge>
                <StatusBadge tone={m.can_carry_full_load ? 'emerald' : 'neutral'}>
                  {m.can_carry_full_load ? 'Fits full load' : 'Partial'}
                </StatusBadge>
              </div>
              <div className="text-sm font-semibold text-[#0F172A] dark:text-[#FAFAFA]">{m.name}</div>
              <div className="flex gap-2">
                <a href={`tel:${m.phone}`} className="fm-btn-secondary flex-1">Call</a>
                <a href={m.whatsapp_url} target="_blank" rel="noreferrer" className="flex-1 inline-flex items-center justify-center rounded-lg bg-[#10B981] py-2 text-xs font-semibold text-white">SOS Chat</a>
              </div>
            </div>
          ))}
        </div>
      </div>
    )}
  </div>
);

export const OpsPanel: React.FC<{
  user: AuthUser;
  vehicles: Vehicle[];
  opsView: 'settlement' | 'alerts' | 'mechanics';
  settlements: any[];
  roadAlerts: any[];
  mechanics: any[];
  newSettle: any;
  newAlert: any;
  newMech: any;
  onOpsView: (v: 'settlement' | 'alerts' | 'mechanics') => void;
  onNewSettleChange: (next: any) => void;
  onNewAlertChange: (next: any) => void;
  onNewMechChange: (next: any) => void;
  onRefresh: () => Promise<void>;
  notify: (m: string) => void;
}> = ({
  user,
  vehicles,
  opsView,
  settlements,
  roadAlerts,
  mechanics,
  newSettle,
  newAlert,
  newMech,
  onOpsView,
  onNewSettleChange,
  onNewAlertChange,
  onNewMechChange,
  onRefresh,
  notify,
}) => (
  <div className="space-y-5">
    <div className="grid sm:grid-cols-3 gap-3">
      {user.role === 'admin' && (
        <button
          type="button"
          onClick={() => onOpsView('settlement')}
          className={`fm-card p-4 text-left ${opsView === 'settlement' ? '!border-[#10B981] bg-[#10B981]/5' : ''}`}
        >
          <Sparkles className="h-5 w-5 text-[#10B981] mb-2" />
          <div className="text-sm font-semibold text-[#0F172A] dark:text-[#FAFAFA]">Trip Settlement</div>
          <div className="text-xs text-[#64748B] dark:text-[#A1A1AA]">Cash due, collected &amp; returns</div>
        </button>
      )}
      <button
        type="button"
        onClick={() => onOpsView('alerts')}
        className={`fm-card p-4 text-left ${opsView === 'alerts' ? '!border-[#F59E0B] bg-[#F59E0B]/5' : ''}`}
      >
        <AlertTriangle className="h-5 w-5 text-[#F59E0B] mb-2" />
        <div className="text-sm font-semibold text-[#0F172A] dark:text-[#FAFAFA]">Road Alerts</div>
        <div className="text-xs text-[#64748B] dark:text-[#A1A1AA]">Report, confirm &amp; approve</div>
      </button>
      <button
        type="button"
        onClick={() => onOpsView('mechanics')}
        className={`fm-card p-4 text-left ${opsView === 'mechanics' ? '!border-[#3B82F6] bg-[#3B82F6]/5' : ''}`}
      >
        <Wrench className="h-5 w-5 text-[#3B82F6] mb-2" />
        <div className="text-sm font-semibold text-[#0F172A] dark:text-[#FAFAFA]">Repair Mechanics</div>
        <div className="text-xs text-[#64748B] dark:text-[#A1A1AA]">Verified breakdown contacts</div>
      </button>
    </div>

    {user.role === 'admin' && opsView === 'settlement' && (
      <div className="grid lg:grid-cols-12 gap-5">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await apiPost<any>('/api/ops/settlements', newSettle);
            await onRefresh();
            notify(`Saved! Shortage: ₹${res.shortage_inr}`);
          }}
          className="lg:col-span-4 fm-card p-5 space-y-3 h-fit"
        >
          <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#FAFAFA]">Record Trip Settlement</h3>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={newSettle.vehicle_id}
              onChange={(e) => {
                const v = vehicles.find((x) => x.id === e.target.value);
                onNewSettleChange({
                  ...newSettle,
                  vehicle_id: e.target.value,
                  driver_name: v?.driver_name || newSettle.driver_name,
                });
              }}
              className="fm-input !text-xs"
            >
              {vehicles.map((v) => <option key={v.id} value={v.id}>{v.id}</option>)}
            </select>
            <input value={newSettle.driver_name} onChange={(e) => onNewSettleChange({ ...newSettle, driver_name: e.target.value })} placeholder="Driver" className="fm-input !text-xs" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div><label className="fm-label">Delivered</label><input type="number" value={newSettle.delivered_count} onChange={(e) => onNewSettleChange({ ...newSettle, delivered_count: Number(e.target.value) })} className="fm-input !text-xs font-mono tabular-nums" /></div>
            <div><label className="fm-label">Returned</label><input type="number" value={newSettle.returned_count} onChange={(e) => onNewSettleChange({ ...newSettle, returned_count: Number(e.target.value) })} className="fm-input !text-xs font-mono tabular-nums" /></div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div><label className="fm-label">Cash Due (₹)</label><input type="number" value={newSettle.cash_due_inr} onChange={(e) => onNewSettleChange({ ...newSettle, cash_due_inr: Number(e.target.value) })} className="fm-input !text-xs font-mono tabular-nums" /></div>
            <div><label className="fm-label">Collected (₹)</label><input type="number" value={newSettle.cash_collected_inr} onChange={(e) => onNewSettleChange({ ...newSettle, cash_collected_inr: Number(e.target.value) })} className="fm-input !text-xs font-mono tabular-nums" /></div>
          </div>
          <button type="submit" className="fm-btn-primary w-full !text-xs">Save Settlement</button>
        </form>

        <div className="lg:col-span-8 fm-card overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#A1A1AA]">
              <tr><th className="px-4 py-3 font-semibold">Truck</th><th className="px-4 py-3 font-semibold">Del.</th><th className="px-4 py-3 font-semibold">Ret.</th><th className="px-4 py-3 font-semibold">Due</th><th className="px-4 py-3 font-semibold">Collected</th><th className="px-4 py-3 font-semibold">Shortage</th></tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#27272A] font-mono tabular-nums">
              {settlements.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 font-sans font-semibold text-[#0F172A] dark:text-[#FAFAFA]">{s.vehicle_id} · {s.driver_name}</td>
                  <td className="px-4 py-3">{s.delivered_count}</td>
                  <td className="px-4 py-3">{s.returned_count}</td>
                  <td className="px-4 py-3">₹{s.cash_due_inr}</td>
                  <td className="px-4 py-3 text-[#10B981] font-semibold">₹{s.cash_collected_inr}</td>
                  <td className={`px-4 py-3 font-semibold ${s.shortage_inr > 0 ? 'text-[#EF4444]' : 'text-[#10B981]'}`}>₹{s.shortage_inr}</td>
                </tr>
              ))}
              {!settlements.length && (
                <tr><td colSpan={6} className="p-8 text-center font-sans text-[#64748B] dark:text-[#A1A1AA]">No settlements recorded yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    )}

    {(opsView === 'alerts' || (user.role !== 'admin' && opsView === 'settlement')) && (
      <div className="grid lg:grid-cols-12 gap-5">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newAlert.title.trim()) return notify('Describe the road issue.');
            await apiPost('/api/ops/alerts', { ...newAlert, reported_by: user.name });
            onNewAlertChange({ ...newAlert, title: '' });
            await onRefresh();
            notify('Road alert reported!');
          }}
          className="lg:col-span-4 fm-card p-5 space-y-3 h-fit"
        >
          <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#FAFAFA]">Report Road Issue</h3>
          <input value={newAlert.title} onChange={(e) => onNewAlertChange({ ...newAlert, title: e.target.value })} placeholder="Issue (e.g. Waterlogging)" className="fm-input !text-xs" />
          <input value={newAlert.area} onChange={(e) => onNewAlertChange({ ...newAlert, area: e.target.value })} placeholder="Area" className="fm-input !text-xs" />
          <select value={newAlert.severity} onChange={(e) => onNewAlertChange({ ...newAlert, severity: e.target.value })} className="fm-input !text-xs">
            <option>High</option><option>Medium</option><option>Low</option>
          </select>
          <button type="submit" className="w-full rounded-lg bg-[#F59E0B] py-2.5 text-xs font-bold text-[#09090B]">Post Alert</button>
        </form>

        <div className="lg:col-span-8 space-y-3">
          {roadAlerts.map((a) => (
            <div key={a.id} className="fm-card p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-[#0F172A] dark:text-[#FAFAFA]">{a.title}</span>
                  <StatusBadge tone={a.approved ? 'emerald' : 'amber'}>{a.approved ? 'Approved' : 'Pending'}</StatusBadge>
                </div>
                <div className="text-xs text-[#64748B] dark:text-[#A1A1AA] mt-0.5">
                  {a.area} · {a.severity} · {a.confirmations} confirmation(s)
                </div>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={async () => { await apiPost(`/api/ops/alerts/${a.id}/confirm`); await onRefresh(); }} className="fm-btn-secondary">Confirm</button>
                {user.role === 'admin' && (
                  <button type="button" onClick={async () => { await apiPost(`/api/ops/alerts/${a.id}/approve`); await onRefresh(); }} className="fm-btn-primary !py-2 !px-3.5 !text-xs">
                    {a.approved ? 'Unapprove' : 'Approve'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    )}

    {opsView === 'mechanics' && (
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 grid sm:grid-cols-2 gap-3.5">
          {mechanics.map((m) => (
            <div key={m.id} className="fm-card-interactive p-4 space-y-2.5">
              <div className="text-sm font-semibold text-[#0F172A] dark:text-[#FAFAFA]">{m.name}</div>
              <div className="text-xs text-[#64748B] dark:text-[#A1A1AA]">{m.area} · {m.specialty}</div>
              <div className="flex gap-2 pt-1">
                <a href={`tel:${m.phone}`} className="fm-btn-secondary flex-1"><Phone className="h-3.5 w-3.5" /> Call</a>
                <a href={`https://wa.me/91${String(m.phone).replace(/\D/g, '').slice(-10)}`} target="_blank" rel="noreferrer" className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#10B981] py-2 text-xs font-semibold text-white"><MessageCircle className="h-3.5 w-3.5" /> WhatsApp</a>
              </div>
            </div>
          ))}
        </div>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newMech.name.trim() || !newMech.phone.trim()) return notify('Enter name and phone.');
            await apiPost('/api/ops/mechanics', { ...newMech, consent_shared: true });
            onNewMechChange({ ...newMech, name: '', phone: '' });
            await onRefresh();
            notify('Mechanic added!');
          }}
          className="lg:col-span-4 fm-card p-5 space-y-3 h-fit"
        >
          <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#FAFAFA]">Add Mechanic</h3>
          <input value={newMech.name} onChange={(e) => onNewMechChange({ ...newMech, name: e.target.value })} placeholder="Shop Name *" className="fm-input !text-xs" />
          <input value={newMech.area} onChange={(e) => onNewMechChange({ ...newMech, area: e.target.value })} placeholder="Area" className="fm-input !text-xs" />
          <input value={newMech.specialty} onChange={(e) => onNewMechChange({ ...newMech, specialty: e.target.value })} placeholder="Specialty" className="fm-input !text-xs" />
          <input value={newMech.phone} onChange={(e) => onNewMechChange({ ...newMech, phone: e.target.value })} placeholder="Phone *" className="fm-input !text-xs" />
          <button type="submit" className="fm-btn-primary w-full !text-xs">+ Add Mechanic</button>
        </form>
      </div>
    )}
  </div>
);
