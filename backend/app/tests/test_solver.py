import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from app.services.benchmark import parse_vrp_text, parse_yaml_instance, solve_benchmark_instance
from app.services.routing_matrix import build_haversine_matrix
from app.services.solver import (
    OBJECTIVE_PROFILES,
    check_route_delivery_return_load,
    solve_baseline_nearest_depot,
    solve_ortools_mdcvrp,
    validate_solution,
)


def _small_case():
    depots = [
        {"id": "D1", "name": "West Depot", "lat": 17.70, "lon": 83.20, "active": True},
        {"id": "D2", "name": "East Depot", "lat": 17.74, "lon": 83.34, "active": True},
    ]
    vehicles = [
        {"id": "V1", "reg_number": "AP39-01", "category": "Mini", "depot_id": "D1", "weight_capacity_kg": 200, "volume_capacity_m3": 4, "cost_per_km": 10, "fixed_cost": 200, "mileage_km_per_l": 15, "fuel_type": "Diesel", "driver_name": "A", "shift_start_min": 360, "shift_end_min": 1140, "max_distance_km": 200, "available": True},
        {"id": "V2", "reg_number": "AP39-02", "category": "Mini", "depot_id": "D2", "weight_capacity_kg": 200, "volume_capacity_m3": 4, "cost_per_km": 10, "fixed_cost": 200, "mileage_km_per_l": 15, "fuel_type": "Diesel", "driver_name": "B", "shift_start_min": 360, "shift_end_min": 1140, "max_distance_km": 200, "available": True},
    ]
    shipments = [
        {"id": "S1", "customer_name": "C1", "area": "A", "lat": 17.705, "lon": 83.21, "weight_kg": 80, "volume_m3": 1.0, "priority": "High", "tw_start_min": 420, "tw_end_min": 1080, "service_min": 10},
        {"id": "S2", "customer_name": "C2", "area": "B", "lat": 17.71, "lon": 83.22, "weight_kg": 90, "volume_m3": 1.0, "priority": "Normal", "tw_start_min": 420, "tw_end_min": 1080, "service_min": 10},
        {"id": "S3", "customer_name": "C3", "area": "C", "lat": 17.745, "lon": 83.33, "weight_kg": 100, "volume_m3": 1.0, "priority": "Critical", "tw_start_min": 420, "tw_end_min": 1080, "service_min": 10},
    ]
    nodes = [(d["id"], d["lat"], d["lon"]) for d in depots] + [(s["id"], s["lat"], s["lon"]) for s in shipments]
    node_idx = {nid: i for i, (nid, _, _) in enumerate(nodes)}
    dist_km, dur_min, _ = build_haversine_matrix([(lat, lon) for _, lat, lon in nodes])
    return depots, vehicles, shipments, dist_km, dur_min, node_idx


def test_mdcvrp_solver_and_validator_pass():
    depots, vehicles, shipments, dist_km, dur_min, node_idx = _small_case()
    base = solve_baseline_nearest_depot(depots, vehicles, shipments, dist_km, dur_min, node_idx)
    opt = solve_ortools_mdcvrp(depots, vehicles, shipments, dist_km, dur_min, node_idx, time_limit_s=2)
    assert base["validation"]["passed"] is True
    assert opt["validation"]["passed"] is True
    assert opt["metrics"]["served_count"] == 3
    assert opt["metrics"]["unassigned_count"] == 0


def test_unavailable_vehicle_never_dispatched():
    depots, vehicles, shipments, dist_km, dur_min, node_idx = _small_case()
    vehicles[0]["available"] = False
    opt = solve_ortools_mdcvrp(depots, vehicles, shipments, dist_km, dur_min, node_idx, time_limit_s=2)
    used_ids = [r["vehicle_id"] for r in opt["routes"]]
    assert "V1" not in used_ids


def test_benchmark_vrp_and_yaml_parsers():
    vrp = """NAME : tiny
CAPACITY : 20
NODE_COORD_SECTION
1 0 0
2 3 4
3 10 0
DEMAND_SECTION
1 0
2 10
3 10
DEPOT_SECTION
1
-1
EOF"""
    p = parse_vrp_text(vrp)
    r = solve_benchmark_instance(p, time_limit_s=2)
    assert r["status"] == "PASS"
    assert r["served"] == 2

    yml = """name: tiny_y
capacity: 25
depots: [1]
coordinates:
  1: [0, 0]
  2: [5, 0]
demands:
  1: 0
  2: 10
"""
    py = parse_yaml_instance(yml)
    ry = solve_benchmark_instance(py, time_limit_s=2)
    assert ry["status"] == "PASS"


def test_all_five_objective_profiles_pass_validation():
    depots, vehicles, shipments, dist_km, dur_min, node_idx = _small_case()
    for mode in OBJECTIVE_PROFILES:
        opt = solve_ortools_mdcvrp(depots, vehicles, shipments, dist_km, dur_min, node_idx, objective_mode=mode, time_limit_s=1)
        assert opt["validation"]["passed"] is True, f"Mode {mode} failed validation: {opt['validation']}"
        assert len(opt["validation"]["checks"]) == 11


def test_depot_closure_redistributes_orders():
    depots, vehicles, shipments, dist_km, dur_min, node_idx = _small_case()
    depots[0]["active"] = False
    # Give D2 vehicle enough capacity to serve all 3
    vehicles[1]["weight_capacity_kg"] = 400
    opt = solve_ortools_mdcvrp(depots, vehicles, shipments, dist_km, dur_min, node_idx, time_limit_s=2)
    assert opt["validation"]["passed"] is True
    assert all(r["depot_id"] == "D2" for r in opt["routes"])


def test_infeasible_oversized_shipment_reported_as_unassigned():
    depots, vehicles, shipments, dist_km, dur_min, node_idx = _small_case()
    shipments[0]["weight_kg"] = 9999  # exceeds every vehicle capacity
    opt = solve_ortools_mdcvrp(depots, vehicles, shipments, dist_km, dur_min, node_idx, time_limit_s=1)
    assert "S1" in opt["unassigned_ids"]
    assert opt["validation"]["passed"] is True
    assert opt["validation"]["permitted_unassigned_count"] >= 1


def test_validator_rejects_duplicate_and_overloaded_routes():
    depots, vehicles, shipments, dist_km, dur_min, node_idx = _small_case()
    bad_routes = [{
        "vehicle_id": "V1",
        "depot_id": "D1",
        "distance_km": 999.0,
        "cost_inr": 999.0,
        "stops": [
            {"shipment_id": "S1", "arrival_min": 420},
            {"shipment_id": "S1", "arrival_min": 440},
            {"shipment_id": "S2", "arrival_min": 460},
            {"shipment_id": "S3", "arrival_min": 480},
        ],
    }]
    val = validate_solution(depots, vehicles, shipments, bad_routes, [], dist_km, dur_min, node_idx)
    assert val["passed"] is False
    failed = {c["name"] for c in val["checks"] if c["status"] == "FAIL"}
    assert "Delivery uniqueness & coverage" in failed
    assert "Weight capacity compliance" in failed
    assert "Solver distance & cost consistency" in failed


def test_simultaneous_delivery_return_load_s1_s2():
    """
    Exact required test case:
    - Capacity = 10, Departure load = 9 (4 + 5)
    - S1: deliver 4, return 6
    - S2: deliver 5, return 2
    - S1 -> S2: 9 - 4 + 6 = 11 > 10 (MUST BE REJECTED)
    - S2 -> S1: 9 - 5 + 2 = 6 <= 10, then 6 - 4 + 6 = 8 <= 10 (MUST BE ACCEPTED)
    """
    smap = {
        "S1": {"id": "S1", "weight_kg": 4, "return_weight_kg": 6, "volume_m3": 0, "return_volume_m3": 0},
        "S2": {"id": "S2", "weight_kg": 5, "return_weight_kg": 2, "volume_m3": 0, "return_volume_m3": 0},
    }
    bad = check_route_delivery_return_load([{"shipment_id": "S1"}, {"shipment_id": "S2"}], smap, wt_cap=10, vol_cap=10)
    assert bad["ok"] is False
    assert bad["departure_wt"] == 9
    assert bad["wt_trace"] == [9, 11, 8]

    good = check_route_delivery_return_load([{"shipment_id": "S2"}, {"shipment_id": "S1"}], smap, wt_cap=10, vol_cap=10)
    assert good["ok"] is True
    assert good["departure_wt"] == 9
    assert good["wt_trace"] == [9, 6, 8]
