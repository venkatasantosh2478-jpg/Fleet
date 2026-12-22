import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  FileSpreadsheet,
  Home,
  MapPin,
  MessageCircle,
  Navigation,
  Package,
  Phone,
  Truck,
  Warehouse,
  Wrench,
  Zap,
} from 'lucide-react';
import { apiDownloadZip, apiGet, apiPost, apiUpload } from './api';
import { AgentsPanel, DriverRoutePanel, OpsPanel } from './components/AgentsPanel';
import { BenchmarkPanel } from './components/BenchmarkPanel';
import { FleetOverview } from './components/FleetOverview';
import { LoginScreen } from './components/LoginScreen';
import { DriverSheetsPanel, ReportsPanel } from './components/ReportsPanel';
import { RouteMap } from './components/RouteMap';
import { Sidebar, type NavItem } from './components/Sidebar';
import { FleetDataPanel, WhatIfSolverPanel } from './components/SolverControls';
import { SkeletonCard, StatusBadge } from './components/StatusBadges';
import { TopNav } from './components/TopNav';
import { AuthProvider, useAuth, type Role } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import type {
  BenchmarkResult,
  CostConfig,
  Depot,
  OptimizationResult,
  Shipment,
  Vehicle,
} from './types';

type Tab =
  | 'home'
  | 'map'
  | 'drivers'
  | 'nearby'
  | 'changes'
  | 'savings'
  | 'setup'
  | 'files'
  | 'my_route'
  | 'book_truck'
  | 'find_trucks'
  | 'ops';

const DEFAULT_TAB_BY_ROLE: Record<Role, Tab> = {
  admin: 'home',
  driver: 'my_route',
  agent: 'nearby',
  customer: 'book_truck',
};

function FleetMindApp() {
  const { user, signOut } = useAuth();
  const [tab, setTab] = useState<Tab>('home');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  const [depots, setDepots] = useState<Depot[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [config, setConfig] = useState<CostConfig>({
    fuel_price_per_l: 98,
    operating_days_per_month: 26,
    avg_speed_kmph: 28,
    unassigned_penalty: 50000,
    solver_time_limit_s: 5,
  });
  const [latest, setLatest] = useState<OptimizationResult | null>(null);
  const [simResult, setSimResult] = useState<OptimizationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [mapMode, setMapMode] = useState<'optimized' | 'baseline'>('optimized');
  const [selectedVehicle, setSelectedVehicle] = useState<string | null>(null);
  const [toast, setToast] = useState('');
  const [backendError, setBackendError] = useState('');
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );

  const [deliveredIds, setDeliveredIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('fm_delivered_ids') || '[]');
    } catch {
      return [];
    }
  });

  const [simType, setSimType] = useState<'breakdown' | 'depot_closure' | 'demand_surge' | 'urgent_order'>('breakdown');
  const [simTarget, setSimTarget] = useState('V-01');
  const [surgePct, setSurgePct] = useState(25);
  const [sheetLang, setSheetLang] = useState<'te' | 'en'>('te');

  const [agentsList, setAgentsList] = useState<any[]>([]);
  const [listings, setListings] = useState<any[]>([]);
  const [hubView, setHubView] = useState<'share' | 'bulk' | 'sos'>('share');
  const [sosMatches, setSosMatches] = useState<any[]>([]);
  const [sosForm, setSosForm] = useState({
    breakdown_lat: 17.7475,
    breakdown_lon: 83.2351,
    load_kg: 450,
    location_note: 'Near NAD Junction, Vizag',
  });
  const [newAgent, setNewAgent] = useState({
    company_name: '',
    owner_name: '',
    phone: '',
    city: 'Vizag',
    office_address: '',
    vehicle_category: 'Mini Truck',
    available_kg: 1000,
    rate_per_km: 15,
    status: 'Return Empty',
    corridor: 'Odisha → Vizag',
  });
  const [newListing, setNewListing] = useState({
    listing_type: 'buyer_bulk',
    title: '',
    requester_name: '',
    phone: '',
    origin_city: 'Dwaraka Nagar',
    dest_city: 'Rushikonda',
    weight_kg: 500,
    offered_inr: 2000,
    notes: '',
  });

  const [dataView, setDataView] = useState<'orders' | 'trucks' | 'hubs'>('orders');
  const [csvReport, setCsvReport] = useState<{ imported: number; errors: string[] } | null>(null);
  const [newShip, setNewShip] = useState({
    id: '',
    customer_name: '',
    area: 'MVP Colony',
    lat: 17.7416,
    lon: 83.3385,
    weight_kg: 120,
    volume_m3: 0.8,
    priority: 'High',
  });

  const [copilotQ, setCopilotQ] = useState('');
  const [copilotLog, setCopilotLog] = useState<{ q: string; a: string }[]>([]);
  const [benchResults, setBenchResults] = useState<BenchmarkResult[]>([]);
  const [benchLoading, setBenchLoading] = useState(false);

  const [settlements, setSettlements] = useState<any[]>([]);
  const [roadAlerts, setRoadAlerts] = useState<any[]>([]);
  const [mechanics, setMechanics] = useState<any[]>([]);
  const [opsView, setOpsView] = useState<'settlement' | 'alerts' | 'mechanics'>('settlement');
  const [newSettle, setNewSettle] = useState({
    vehicle_id: 'V-01',
    driver_name: 'Ramesh Naidu',
    delivered_count: 6,
    returned_count: 1,
    cash_due_inr: 4500,
    cash_collected_inr: 4500,
    note: '',
  });
  const [newAlert, setNewAlert] = useState({ title: '', area: 'NAD Junction', severity: 'Medium' });
  const [newMech, setNewMech] = useState({
    name: '',
    area: 'Autonagar',
    specialty: 'Engine / Tyre / Breakdown',
    phone: '',
  });

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3200);
  };

  useEffect(() => {
    const t = window.setInterval(() => {
      setClock(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }, 30000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    if (user) setTab(DEFAULT_TAB_BY_ROLE[user.role]);
  }, [user?.role]);

  const loadState = async () => {
    try {
      const data = await apiGet<any>('/api/state');
      setDepots(data.depots || []);
      setVehicles(data.vehicles || []);
      setShipments(data.shipments || []);
      if (data.cost_config) setConfig(data.cost_config);
      if (data.latest_run) setLatest(data.latest_run);
      const mp = await apiGet<any>('/api/marketplace');
      setAgentsList(mp.agents || []);
      setListings(mp.listings || []);
      try {
        const ops = await apiGet<any>('/api/ops');
        setSettlements(ops.settlements || []);
        setRoadAlerts(ops.alerts || []);
        setMechanics(ops.mechanics || []);
      } catch {
        // Older backend instance without /api/ops
      }
      setBackendError('');
    } catch {
      setBackendError('Backend API is unreachable. Start the FleetMind server on port 8000 to sync live routes.');
    } finally {
      setInitialLoading(false);
    }
  };

  useEffect(() => {
    loadState();
  }, []);

  const toggleDelivered = (sid: string) => {
    setDeliveredIds((prev) => {
      const next = prev.includes(sid) ? prev.filter((id) => id !== sid) : [...prev, sid];
      localStorage.setItem('fm_delivered_ids', JSON.stringify(next));
      return next;
    });
  };

  const handlePlanRoutes = async () => {
    setLoading(true);
    try {
      const res = await apiPost<OptimizationResult>('/api/optimize', {
        objective_mode: 'min_cost',
        time_limit_s: config.solver_time_limit_s || 5,
        prefer_osrm: true,
        enforce_time_windows: true,
        label: 'Daily Route Plan',
      });
      setLatest(res);
      setSimResult(null);
      setSelectedVehicle(null);
      notify(res.optimized.validation.passed ? 'Routes solved. All constraints passed.' : 'Routes ready — review warnings.');
    } catch (e: any) {
      notify(`Could not plan routes: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleSimulate = async () => {
    setLoading(true);
    try {
      const res = await apiPost<OptimizationResult>('/api/simulate', {
        scenario_type: simType,
        target_id: simTarget,
        surge_pct: surgePct,
        objective_mode: 'min_cost',
        prefer_osrm: true,
        time_limit_s: 5,
      });
      setSimResult(res);
      notify('Backup scenario solved.');
    } catch (e: any) {
      notify(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleUploadOrders = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await apiUpload<any>('/api/shipments/upload', fd);
      setCsvReport({ imported: res.imported || 0, errors: res.errors || [] });
      await loadState();
      notify(`Imported ${res.imported} orders.`);
    } catch (err: any) {
      notify(err.message);
    }
  };

  const handleAddOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShip.customer_name.trim()) return notify('Enter shop name.');
    const sid = (newShip.id || `SH-${Math.floor(200 + Math.random() * 799)}`).trim();
    await apiPost('/api/shipments', {
      ...newShip,
      id: sid,
      address: newShip.area,
      packages: Math.max(1, Math.round(newShip.weight_kg / 25)),
      tw_start_min: 450,
      tw_end_min: 1080,
      service_min: 12,
    });
    setNewShip({ ...newShip, id: '', customer_name: '' });
    await loadState();
    notify(`Order added (${sid})`);
  };

  const handleExportCsv = () => {
    if (!latest) return;
    const rows = [['Truck', 'Driver', 'Hub', 'Stop', 'Shop', 'Area', 'Weight(kg)', 'Km']];
    latest.optimized.routes.forEach((r) =>
      r.stops.forEach((st, i) =>
        rows.push([r.vehicle_id, r.driver_name, r.depot_name, String(i + 1), st.customer_name, st.area, String(st.weight_kg), String(st.leg_km)])
      )
    );
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'today_delivery_plan.csv';
    a.click();
  };

  const handleAsk = async (qText: string) => {
    const q = qText.trim();
    if (!q) return;
    try {
      const res = await apiPost<{ answer: string }>('/api/copilot', { question: q });
      setCopilotLog((prev) => [{ q, a: res.answer }, ...prev]);
      setCopilotQ('');
    } catch (e: any) {
      notify(e.message);
    }
  };

  const activePlan = simResult || latest;
  const shownRoutes =
    activePlan && mapMode === 'optimized'
      ? activePlan.optimized.routes
      : activePlan && mapMode === 'baseline'
      ? activePlan.baseline.routes
      : [];

  const navItems = useMemo<NavItem[]>(() => {
    if (!user) return [];
    if (user.role === 'driver') {
      return [
        { id: 'my_route', label: 'My Route', icon: <Navigation className="h-4 w-4" /> },
        { id: 'nearby', label: 'Breakdown SOS', icon: <Wrench className="h-4 w-4" /> },
        { id: 'ops', label: 'Alerts & Mechanics', icon: <AlertTriangle className="h-4 w-4" /> },
      ];
    }
    if (user.role === 'agent') {
      return [
        { id: 'nearby', label: 'Truck & Load Board', icon: <Truck className="h-4 w-4" /> },
        { id: 'map', label: 'Route Map', icon: <MapPin className="h-4 w-4" /> },
        { id: 'ops', label: 'Alerts & Mechanics', icon: <AlertTriangle className="h-4 w-4" /> },
      ];
    }
    if (user.role === 'customer') {
      return [
        { id: 'book_truck', label: 'Book a Truck', icon: <Package className="h-4 w-4" /> },
        { id: 'find_trucks', label: 'Nearby Trucks', icon: <Truck className="h-4 w-4" /> },
      ];
    }
    return [
      { id: 'home', label: 'Overview', icon: <Home className="h-4 w-4" /> },
      { id: 'map', label: 'Route Map', icon: <MapPin className="h-4 w-4" /> },
      { id: 'drivers', label: 'Driver Sheets', icon: <MessageCircle className="h-4 w-4" /> },
      { id: 'nearby', label: 'Agents & SOS', icon: <Truck className="h-4 w-4" /> },
      { id: 'ops', label: 'Ops & Alerts', icon: <AlertTriangle className="h-4 w-4" /> },
      { id: 'changes', label: 'What-If Solver', icon: <Zap className="h-4 w-4" /> },
      { id: 'savings', label: 'Reports & Cost', icon: <BarChart3 className="h-4 w-4" /> },
      { id: 'setup', label: 'Orders & Fleet', icon: <Warehouse className="h-4 w-4" /> },
      { id: 'files', label: 'Benchmarks', icon: <FileSpreadsheet className="h-4 w-4" /> },
    ];
  }, [user]);

  const driverRoute =
    activePlan?.optimized.routes.find((r) => r.vehicle_id === (user?.vehicleId || 'V-01')) ||
    activePlan?.optimized.routes[0];

  if (!user) {
    return (
      <LoginScreen
        hubsCount={depots.length || 3}
        trucksCount={vehicles.length || 9}
        ordersCount={shipments.length || 28}
        onSignedIn={notify}
      />
    );
  }

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#0F172A] dark:bg-[#09090B] dark:text-[#FAFAFA] transition-colors">
      <Sidebar
        user={user}
        navItems={navItems}
        activeTab={tab}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        onSelectTab={(id) => setTab(id as Tab)}
        onReset={
          user.role === 'admin'
            ? async () => {
                await apiPost('/api/demo/reset');
                await loadState();
                setSimResult(null);
                localStorage.removeItem('fm_delivered_ids');
                setDeliveredIds([]);
                notify('Sample data reset.');
              }
            : undefined
        }
        onSignOut={signOut}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopNav
          user={user}
          pageTitle={navItems.find((n) => n.id === tab)?.label || 'FleetMind'}
          clock={clock}
          backendOnline={!backendError}
          validationPassed={activePlan ? activePlan.optimized.validation.passed : null}
          loading={loading}
          hasLatest={!!latest}
          navItems={navItems}
          activeTab={tab}
          onSelectTab={(id) => setTab(id as Tab)}
          onExportCsv={handleExportCsv}
          onPlanRoutes={handlePlanRoutes}
          onSignOut={signOut}
        />

        <main key={tab} className="flex-1 px-4 sm:px-6 py-6 space-y-6 overflow-y-auto animate-view">
          {backendError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-3 text-xs sm:text-sm text-[#DC2626] dark:text-[#FCA5A5]">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{backendError}</span>
            </div>
          )}

          {initialLoading && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          )}

          {!initialLoading && tab === 'home' && (
            <FleetOverview
              depots={depots}
              vehicles={vehicles}
              shipments={shipments}
              activePlan={activePlan}
              deliveredCount={deliveredIds.length}
              loading={loading}
              copilotQ={copilotQ}
              copilotLog={copilotLog}
              onCopilotQChange={setCopilotQ}
              onAsk={handleAsk}
              onPlanRoutes={handlePlanRoutes}
              onNavigateTab={(t) => setTab(t)}
            />
          )}

          {!initialLoading && tab === 'map' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-white p-1 dark:border-[#27272A] dark:bg-[#111114]">
                  <button
                    type="button"
                    onClick={() => {
                      setMapMode('optimized');
                      setSelectedVehicle(null);
                    }}
                    className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      mapMode === 'optimized'
                        ? 'bg-[#3B82F6] text-white'
                        : 'text-[#64748B] dark:text-[#A1A1AA]'
                    }`}
                  >
                    Smart Plan
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMapMode('baseline');
                      setSelectedVehicle(null);
                    }}
                    className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      mapMode === 'baseline'
                        ? 'bg-slate-700 text-white'
                        : 'text-[#64748B] dark:text-[#A1A1AA]'
                    }`}
                  >
                    Baseline
                  </button>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setSelectedVehicle(null)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap border transition-colors ${
                      !selectedVehicle
                        ? 'border-[#3B82F6] bg-[#3B82F6] text-white'
                        : 'border-[#E2E8F0] bg-white text-[#64748B] dark:border-[#27272A] dark:bg-[#111114] dark:text-[#A1A1AA]'
                    }`}
                  >
                    All Trucks
                  </button>
                  {shownRoutes.map((rt) => (
                    <button
                      key={rt.vehicle_id}
                      type="button"
                      onClick={() => setSelectedVehicle(rt.vehicle_id)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap font-mono border transition-colors ${
                        selectedVehicle === rt.vehicle_id
                          ? 'border-[#3B82F6] bg-[#3B82F6]/15 text-[#2563EB] dark:text-[#60A5FA]'
                          : 'border-[#E2E8F0] bg-white text-[#64748B] dark:border-[#27272A] dark:bg-[#111114] dark:text-[#A1A1AA]'
                      }`}
                    >
                      {rt.vehicle_id} · {rt.stops.length}
                    </button>
                  ))}
                </div>
              </div>

              <RouteMap
                depots={depots}
                shipments={shipments}
                routes={shownRoutes}
                selectedVehicleId={selectedVehicle}
                unassignedIds={activePlan?.optimized.unassigned_ids || []}
                alerts={roadAlerts}
                onSelectVehicle={setSelectedVehicle}
              />
            </div>
          )}

          {!initialLoading && tab === 'drivers' && (
            <DriverSheetsPanel activePlan={activePlan} sheetLang={sheetLang} onLangChange={setSheetLang} />
          )}

          {!initialLoading && tab === 'my_route' && (
            <DriverRoutePanel
              driverRoute={driverRoute}
              deliveredIds={deliveredIds}
              sheetLang={sheetLang}
              onLangChange={setSheetLang}
              onToggleDelivered={toggleDelivered}
            />
          )}

          {!initialLoading && tab === 'nearby' && (
            <AgentsPanel
              user={user}
              hubView={hubView}
              agentsList={agentsList}
              listings={listings}
              sosMatches={sosMatches}
              sosForm={sosForm}
              newAgent={newAgent}
              onHubView={setHubView}
              onSosFormChange={setSosForm}
              onSosMatches={setSosMatches}
              onNewAgentChange={setNewAgent}
              onRefresh={loadState}
              notify={notify}
            />
          )}

          {!initialLoading && tab === 'ops' && (
            <OpsPanel
              user={user}
              vehicles={vehicles}
              opsView={opsView}
              settlements={settlements}
              roadAlerts={roadAlerts}
              mechanics={mechanics}
              newSettle={newSettle}
              newAlert={newAlert}
              newMech={newMech}
              onOpsView={setOpsView}
              onNewSettleChange={setNewSettle}
              onNewAlertChange={setNewAlert}
              onNewMechChange={setNewMech}
              onRefresh={loadState}
              notify={notify}
            />
          )}

          {!initialLoading && tab === 'changes' && (
            <WhatIfSolverPanel
              vehicles={vehicles}
              depots={depots}
              latest={latest}
              simResult={simResult}
              simType={simType}
              simTarget={simTarget}
              surgePct={surgePct}
              loading={loading}
              onSimType={setSimType}
              onSimTarget={setSimTarget}
              onSurgePct={setSurgePct}
              onSimulate={handleSimulate}
              onClearSim={() => setSimResult(null)}
            />
          )}

          {!initialLoading && tab === 'savings' && (
            <ReportsPanel
              config={config}
              activePlan={activePlan}
              onConfigChange={setConfig}
              onSaveConfig={async (e) => {
                e.preventDefault();
                await apiPost('/api/config', config);
                notify('Configuration saved.');
              }}
            />
          )}

          {!initialLoading && tab === 'setup' && (
            <FleetDataPanel
              depots={depots}
              vehicles={vehicles}
              shipments={shipments}
              dataView={dataView}
              csvReport={csvReport}
              newShip={newShip}
              onDataView={setDataView}
              onUploadOrders={handleUploadOrders}
              onNewShipChange={setNewShip}
              onAddOrder={handleAddOrder}
              onRefresh={loadState}
            />
          )}

          {!initialLoading && tab === 'files' && (
            <BenchmarkPanel
              results={benchResults}
              loading={benchLoading}
              onRunSamples={async () => {
                setBenchLoading(true);
                const res = await apiPost<{ results: BenchmarkResult[] }>('/api/benchmark/samples');
                setBenchResults(res.results || []);
                setBenchLoading(false);
              }}
              onUploadFiles={async (e) => {
                const files = e.target.files;
                if (!files?.length) return;
                const fd = new FormData();
                Array.from(files).forEach((f) => fd.append('files', f));
                setBenchLoading(true);
                const res = await apiUpload<{ results: BenchmarkResult[] }>('/api/benchmark/upload', fd);
                setBenchResults(res.results || []);
                setBenchLoading(false);
              }}
              onDownloadZip={async () => {
                const blob = await apiDownloadZip(benchResults);
                const a = document.createElement('a');
                a.href = URL.createObjectURL(blob);
                a.download = 'solved_routes.zip';
                a.click();
              }}
            />
          )}

          {!initialLoading && tab === 'book_truck' && (
            <div className="grid lg:grid-cols-12 gap-5">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newListing.title.trim() || !newListing.phone.trim())
                    return notify('Enter load details and phone.');
                  await apiPost('/api/marketplace/listings', { ...newListing, requester_name: user.name });
                  setNewListing({ ...newListing, title: '', phone: '' });
                  await loadState();
                  notify('Booking posted!');
                }}
                className="lg:col-span-5 fm-card p-5 space-y-3 h-fit"
              >
                <h2 className="text-base font-bold text-[#0F172A] dark:text-[#FAFAFA]">Book a Truck</h2>
                <p className="text-xs text-[#64748B] dark:text-[#A1A1AA]">For hotels, events, catering &amp; bulk shifting.</p>
                <input value={newListing.title} onChange={(e) => setNewListing({ ...newListing, title: e.target.value })} placeholder="Load description" className="fm-input" />
                <input value={newListing.phone} onChange={(e) => setNewListing({ ...newListing, phone: e.target.value })} placeholder="Phone / WhatsApp *" className="fm-input" />
                <div className="grid grid-cols-2 gap-2.5">
                  <input value={newListing.origin_city} onChange={(e) => setNewListing({ ...newListing, origin_city: e.target.value })} placeholder="Pickup area" className="fm-input" />
                  <input value={newListing.dest_city} onChange={(e) => setNewListing({ ...newListing, dest_city: e.target.value })} placeholder="Drop area" className="fm-input" />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <input type="number" value={newListing.weight_kg} onChange={(e) => setNewListing({ ...newListing, weight_kg: Number(e.target.value) })} placeholder="Weight (kg)" className="fm-input font-mono tabular-nums" />
                  <input type="number" value={newListing.offered_inr} onChange={(e) => setNewListing({ ...newListing, offered_inr: Number(e.target.value) })} placeholder="Budget (₹)" className="fm-input font-mono tabular-nums" />
                </div>
                <button type="submit" className="fm-btn-primary w-full">Post Truck Request</button>
              </form>

              <div className="lg:col-span-7 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#A1A1AA]">
                  Open Booking Requests
                </h3>
                {listings.map((l) => (
                  <div key={l.id} className="fm-card-interactive p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-[#0F172A] dark:text-[#FAFAFA]">{l.title}</div>
                      <div className="text-xs font-mono text-[#64748B] dark:text-[#A1A1AA]">{l.origin_city} → {l.dest_city} · {l.weight_kg} kg</div>
                    </div>
                    <div className="text-right">
                      <div className="text-base font-bold font-mono text-[#10B981]">₹{l.offered_inr}</div>
                      <StatusBadge tone="neutral">{l.status}</StatusBadge>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!initialLoading && tab === 'find_trucks' && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {agentsList.map((a) => {
                const num = String(a.phone || '').replace(/\D/g, '');
                const fullNum = num.length === 10 ? `91${num}` : num;
                return (
                  <div key={a.id} className="fm-card-interactive p-4 space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="text-sm font-semibold text-[#0F172A] dark:text-[#FAFAFA]">{a.owner_name}</div>
                        <div className="text-xs text-[#64748B] dark:text-[#A1A1AA]">{a.city} · {a.corridor}</div>
                      </div>
                      <StatusBadge tone="emerald">{a.status}</StatusBadge>
                    </div>
                    <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-mono tabular-nums flex justify-between dark:border-[#27272A] dark:bg-[#09090B]">
                      <span>{a.available_kg} kg ({a.vehicle_category})</span>
                      <span className="text-[#10B981] font-semibold">₹{a.rate_per_km}/km</span>
                    </div>
                    <div className="flex gap-2">
                      <a href={`tel:${a.phone}`} className="fm-btn-secondary flex-1"><Phone className="h-3.5 w-3.5" /> Call</a>
                      <a href={`https://wa.me/${fullNum}`} target="_blank" rel="noreferrer" className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#10B981] py-2 text-xs font-semibold text-white"><MessageCircle className="h-3.5 w-3.5" /> WhatsApp</a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>
      </div>

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 rounded-xl border border-[#10B981]/30 bg-[#0F172A] px-4 py-2.5 text-xs font-semibold text-white shadow-lg dark:border-[#27272A] dark:bg-[#FAFAFA] dark:text-[#09090B]"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <FleetMindApp />
      </AuthProvider>
    </ThemeProvider>
  );
}
