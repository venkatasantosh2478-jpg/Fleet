export interface Depot {
  id: string;
  name: string;
  area: string;
  address: string;
  lat: number;
  lon: number;
  operating_hours: string;
  max_loading_vehicles: number;
  operating_cost: number;
  stock_kg?: number;
  active: boolean;
  is_demo?: boolean;
}

export interface Vehicle {
  id: string;
  reg_number: string;
  category: string;
  depot_id: string;
  weight_capacity_kg: number;
  volume_capacity_m3: number;
  cost_per_km: number;
  fixed_cost: number;
  mileage_km_per_l: number;
  fuel_type: string;
  driver_name: string;
  driver_phone: string;
  shift_start_min: number;
  shift_end_min: number;
  max_distance_km: number;
  available: boolean;
  is_demo?: boolean;
}

export interface Shipment {
  id: string;
  customer_name: string;
  area: string;
  address: string;
  lat: number;
  lon: number;
  weight_kg: number;
  volume_m3: number;
  packages: number;
  priority: string;
  tw_start_min: number;
  tw_end_min: number;
  service_min: number;
  preferred_depot_id?: string | null;
  locked?: boolean;
  status?: string;
  is_demo?: boolean;
}

export interface CostConfig {
  fuel_price_per_l: number;
  operating_days_per_month: number;
  avg_speed_kmph: number;
  unassigned_penalty: number;
  solver_time_limit_s: number;
}

export interface RouteStop {
  shipment_id: string;
  customer_name: string;
  area: string;
  lat: number;
  lon: number;
  weight_kg: number;
  volume_m3: number;
  priority: string;
  arrival_min: number;
  tw_start_min: number;
  tw_end_min: number;
  leg_km: number;
}

export interface VehicleRoute {
  vehicle_id: string;
  reg_number: string;
  category: string;
  driver_name: string;
  driver_phone: string;
  depot_id: string;
  depot_name: string;
  depot_lat: number;
  depot_lon: number;
  stops: RouteStop[];
  load_kg: number;
  load_m3: number;
  weight_util_pct: number;
  volume_util_pct: number;
  distance_km: number;
  duration_min: number;
  cost_inr: number;
  reason: string;
  polyline?: [number, number][];
}

export interface PlanMetrics {
  total_distance_km: number;
  total_duration_min: number;
  total_cost_inr: number;
  estimated_fuel_inr: number;
  cost_per_delivery_inr: number;
  cost_per_km_inr: number;
  vehicles_deployed: number;
  served_count: number;
  unassigned_count: number;
  weight_utilization_pct: number;
  volume_utilization_pct: number;
}

export interface ValidationCheck {
  name: string;
  status: 'PASS' | 'FAIL';
  detail: string;
}

export interface PlanResult {
  method?: string;
  solver_status: string;
  compute_ms: number;
  reason?: string;
  routes: VehicleRoute[];
  unassigned_ids: string[];
  metrics: PlanMetrics;
  validation: {
    passed: boolean;
    checks: ValidationCheck[];
    recomputed_total_km?: number;
    recomputed_total_cost?: number;
  };
}

export interface AgentReport {
  id: string;
  name: string;
  status: string;
  output: string;
}

export interface RiskItem {
  level: string;
  entity: string;
  reason: string;
  action: string;
}

export interface DriverSheet {
  vehicle_id: string;
  driver_name: string;
  depot_name: string;
  stops_count: number;
  distance_km: number;
  english_sheet: string;
  telugu_sheet: string;
  whatsapp_url: string;
  reason: string;
}

export interface OptimizationResult {
  run_id?: string;
  distance_source: string;
  objective_mode: string;
  scenario_type?: string;
  scenario_note?: string;
  baseline: PlanResult;
  optimized: PlanResult;
  agents: AgentReport[];
  risks: RiskItem[];
  comparison: {
    km_saved: number;
    pct_dist_saved: number;
    cost_saved_inr: number;
    pct_cost_saved: number;
    vehicles_saved: number;
    monthly_projected_savings_inr: number;
  };
  driver_sheets: DriverSheet[];
  is_demo_data: boolean;
}

export interface BenchmarkResult {
  instance_id: string;
  status: string;
  error?: string;
  capacity?: number;
  customers?: number;
  served?: number;
  coverage_pct?: number;
  baseline_distance?: number;
  total_distance?: number;
  improvement_pct?: number;
  vehicles_used?: number;
  capacity_util_pct?: number;
  elapsed_s?: number;
  sol_filename?: string;
  sol_text?: string;
}
