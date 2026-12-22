import math
import time
from typing import Dict, List, Optional
from ortools.constraint_solver import pywrapcp, routing_enums_pb2

PRIORITY_PENALTY_MULT = {
    "Critical": 6.0,
    "High": 3.0,
    "Normal": 1.0,
    "Low": 0.6,
}

OBJECTIVE_PROFILES = {
    "min_cost": {"label": "Minimum Total Cost (₹)", "dist_w": 0.25, "cost_w": 1.0, "time_w": 0.1, "span_w": 0},
    "min_distance": {"label": "Minimum Total Distance (km)", "dist_w": 1.0, "cost_w": 0.05, "time_w": 0.0, "span_w": 0},
    "fastest_fleet": {"label": "Fastest Fleet Completion", "dist_w": 0.2, "cost_w": 0.2, "time_w": 1.0, "span_w": 120},
    "balanced_fleet": {"label": "Balanced Fleet Utilization", "dist_w": 0.4, "cost_w": 0.5, "time_w": 0.2, "span_w": 240},
    "priority_first": {"label": "Priority-First Dispatch", "dist_w": 0.3, "cost_w": 0.6, "time_w": 0.3, "span_w": 60},
}


def check_route_delivery_return_load(stops: List[dict], shipment_map: Dict[str, dict], wt_cap: float, vol_cap: float) -> dict:
    """
    Simultaneous Delivery + Return Load Check (VRPSDP):
    - Departure load = total deliveries on the route.
    - After each stop: load = previous_load - delivered + returned.
    - Never exceeds weight or volume capacity at departure or after any stop.
    """
    dep_wt = sum(float(shipment_map[st["shipment_id"]].get("weight_kg", 0)) for st in stops if st["shipment_id"] in shipment_map)
    dep_vol = sum(float(shipment_map[st["shipment_id"]].get("volume_m3", 0)) for st in stops if st["shipment_id"] in shipment_map)
    load_wt = dep_wt
    load_vol = dep_vol
    peak_wt = load_wt
    peak_vol = load_vol
    wt_trace = [round(load_wt, 2)]
    vol_trace = [round(load_vol, 2)]
    violations = []

    if dep_wt > wt_cap + 1e-6:
        violations.append(f"departure_wt={dep_wt:.1f}>{wt_cap}")
    if dep_vol > vol_cap + 1e-6:
        violations.append(f"departure_vol={dep_vol:.2f}>{vol_cap}")

    for st in stops:
        s = shipment_map.get(st["shipment_id"])
        if not s:
            continue
        load_wt = load_wt - float(s.get("weight_kg", 0)) + float(s.get("return_weight_kg", 0))
        load_vol = load_vol - float(s.get("volume_m3", 0)) + float(s.get("return_volume_m3", 0))
        peak_wt = max(peak_wt, load_wt)
        peak_vol = max(peak_vol, load_vol)
        wt_trace.append(round(load_wt, 2))
        vol_trace.append(round(load_vol, 2))
        if load_wt > wt_cap + 1e-6:
            violations.append(f"after {s['id']}: wt={load_wt:.1f}>{wt_cap}")
        if load_vol > vol_cap + 1e-6:
            violations.append(f"after {s['id']}: vol={load_vol:.2f}>{vol_cap}")

    return {
        "ok": len(violations) == 0,
        "departure_wt": round(dep_wt, 2),
        "peak_wt": round(peak_wt, 2),
        "departure_vol": round(dep_vol, 2),
        "peak_vol": round(peak_vol, 2),
        "wt_trace": wt_trace,
        "vol_trace": vol_trace,
        "violations": violations,
    }


def validate_solution(
    depots: List[dict],
    vehicles: List[dict],
    shipments: List[dict],
    routes: List[dict],
    unassigned_ids: List[str],
    dist_km: List[List[float]],
    dur_min: List[List[float]],
    node_index_by_id: Dict[str, int],
    enforce_time_windows: bool = True,
) -> dict:
    """
    Independent constraint validator that recomputes distance, load, and feasibility.
    Never trusts the solver's reported numbers directly.
    """
    checks = []
    depot_map = {d["id"]: d for d in depots}
    vehicle_map = {v["id"]: v for v in vehicles}
    shipment_map = {s["id"]: s for s in shipments}

    seen_shipments = set()
    duplicates = []
    cap_weight_fail = []
    cap_vol_fail = []
    unavail_fail = []
    depot_fail = []
    endpoint_fail = []
    tw_fail = []
    shift_fail = []
    dist_limit_fail = []

    recomputed_total_km = 0.0
    recomputed_total_cost = 0.0
    reported_total_km = 0.0
    reported_total_cost = 0.0
    arc_fail = []
    service_time_fail = []
    dp_load_fail = []

    for rt in routes:
        vid = rt["vehicle_id"]
        did = rt["depot_id"]
        v = vehicle_map.get(vid)
        d = depot_map.get(did)
        if not v or not v.get("available", True):
            unavail_fail.append(vid)
        if not d or not d.get("active", True):
            depot_fail.append(f"{vid}:{did}")
        if v and v.get("depot_id") != did:
            endpoint_fail.append(f"{vid} home={v.get('depot_id')} used={did}")

        stop_ids = [st["shipment_id"] for st in rt.get("stops", [])]
        if not stop_ids:
            continue

        reported_total_km += float(rt.get("distance_km", 0.0))
        reported_total_cost += float(rt.get("cost_inr", 0.0))

        wt = 0.0
        vol = 0.0
        r_km = 0.0
        curr_idx = node_index_by_id[did]
        curr_t = float(v.get("shift_start_min", 360)) if v else 360.0

        for st in rt.get("stops", []):
            sid = st["shipment_id"]
            if sid in seen_shipments:
                duplicates.append(sid)
            seen_shipments.add(sid)

            s = shipment_map.get(sid)
            if not s:
                endpoint_fail.append(f"unknown:{sid}")
                continue
            if s.get("preferred_depot_id") and s["preferred_depot_id"] != did:
                depot_fail.append(f"{sid} prefers {s['preferred_depot_id']} got {did}")

            nxt_idx = node_index_by_id[sid]
            leg_km = dist_km[curr_idx][nxt_idx]
            leg_min = dur_min[curr_idx][nxt_idx]
            if not math.isfinite(leg_km) or leg_km < 0 or not math.isfinite(leg_min) or leg_min < 0:
                arc_fail.append(f"{vid}:{curr_idx}->{nxt_idx}")
            r_km += leg_km
            expected_arr = max(curr_t + leg_min, float(s.get("tw_start_min", 0)))
            if "arrival_min" in st and float(st["arrival_min"]) + 2.0 < expected_arr:
                service_time_fail.append(f"{sid}:arr={st['arrival_min']}<{round(expected_arr, 1)}")
            curr_t = max(expected_arr, float(st.get("arrival_min", expected_arr)))
            if enforce_time_windows and curr_t > s.get("tw_end_min", 1440) + 1.0:
                tw_fail.append(f"{sid} arr={round(curr_t)} > end={s['tw_end_min']}")
            curr_t += float(s.get("service_min", 10))
            wt += float(s.get("weight_kg", 0))
            vol += float(s.get("volume_m3", 0))
            curr_idx = nxt_idx

        # Return leg back to same depot
        end_idx = node_index_by_id[did]
        ret_km = dist_km[curr_idx][end_idx]
        if not math.isfinite(ret_km) or ret_km < 0:
            arc_fail.append(f"{vid}:{curr_idx}->{end_idx}")
        r_km += ret_km
        curr_t += dur_min[curr_idx][end_idx]

        if v:
            dp = check_route_delivery_return_load(rt.get("stops", []), shipment_map, v["weight_capacity_kg"], v["volume_capacity_m3"])
            if not dp["ok"]:
                dp_load_fail.append(f"{vid} ({'; '.join(dp['violations'])})")
            if wt > v["weight_capacity_kg"] + 1e-6:
                cap_weight_fail.append(f"{vid}:{wt:.1f}>{v['weight_capacity_kg']}")
            if vol > v["volume_capacity_m3"] + 1e-6:
                cap_vol_fail.append(f"{vid}:{vol:.2f}>{v['volume_capacity_m3']}")
            if r_km > v.get("max_distance_km", 500) + 0.5:
                dist_limit_fail.append(f"{vid}:{r_km:.1f}km>{v.get('max_distance_km')}km")
            if curr_t > v.get("shift_end_min", 1440) + 5.0:
                shift_fail.append(f"{vid}:end={round(curr_t)}>{v.get('shift_end_min')}")
            recomputed_total_cost += v.get("fixed_cost", 0) + r_km * v.get("cost_per_km", 0)

        recomputed_total_km += r_km

    missing = [s["id"] for s in shipments if s["id"] not in seen_shipments and s["id"] not in unassigned_ids]
    coverage_ok = len(duplicates) == 0 and len(missing) == 0
    km_diff = abs(recomputed_total_km - reported_total_km)
    cost_diff = abs(recomputed_total_cost - reported_total_cost)
    consistency_ok = km_diff <= 0.5 and cost_diff <= 5.0

    coverage_detail = (
        f"dup={len(duplicates)}, missing={len(missing)}, permitted_unassigned={len(unassigned_ids)}"
        if coverage_ok
        else f"INVALID: dup={duplicates[:3]}, missing={missing[:3]}"
    )

    checks.append({"name": "Delivery uniqueness & coverage", "status": "PASS" if coverage_ok else "FAIL", "detail": coverage_detail})
    checks.append({"name": "Weight capacity compliance", "status": "PASS" if not cap_weight_fail else "FAIL", "detail": ", ".join(cap_weight_fail) or "All vehicles within weight limit"})
    checks.append({"name": "Volume capacity compliance", "status": "PASS" if not cap_vol_fail else "FAIL", "detail": ", ".join(cap_vol_fail) or "All vehicles within volume limit"})
    checks.append({"name": "Vehicle availability", "status": "PASS" if not unavail_fail else "FAIL", "detail": ", ".join(unavail_fail) or "No unavailable vehicles dispatched"})
    checks.append({"name": "Depot eligibility & active status", "status": "PASS" if not depot_fail else "FAIL", "detail": ", ".join(depot_fail) or "All depot assignments valid"})
    checks.append({"name": "Start/end same depot", "status": "PASS" if not endpoint_fail else "FAIL", "detail": ", ".join(endpoint_fail) or "Every route returns to origin depot"})
    checks.append({"name": "Route continuity & valid arcs", "status": "PASS" if not arc_fail else "FAIL", "detail": ", ".join(arc_fail[:4]) or "All consecutive route arcs valid"})
    checks.append({"name": "Time-window & service-time accounting", "status": "PASS" if (not tw_fail and not service_time_fail) else "FAIL", "detail": ", ".join((tw_fail + service_time_fail)[:4]) or "Arrivals & service times consistent"})
    checks.append({"name": "Driver shift & max distance", "status": "PASS" if (not shift_fail and not dist_limit_fail) else "FAIL", "detail": ", ".join((shift_fail + dist_limit_fail)[:4]) or "All routes within shift/distance limits"})
    checks.append({"name": "Solver distance & cost consistency", "status": "PASS" if consistency_ok else "FAIL", "detail": f"Δkm={km_diff:.2f}, Δ₹={cost_diff:.2f}"})
    checks.append({"name": "Delivery + return load check (VRPSDP)", "status": "PASS" if not dp_load_fail else "FAIL", "detail": "; ".join(dp_load_fail[:3]) or "In-route load stays within weight & volume limits after every stop"})

    all_passed = all(c["status"] == "PASS" for c in checks)
    return {
        "passed": all_passed,
        "checks": checks,
        "recomputed_total_km": round(recomputed_total_km, 2),
        "recomputed_total_cost": round(recomputed_total_cost, 2),
        "consistency_delta_km": round(km_diff, 3),
        "consistency_delta_cost": round(cost_diff, 2),
        "permitted_unassigned_count": len(unassigned_ids),
    }


def _summarize_metrics(routes: List[dict], vehicles: List[dict], shipments: List[dict], unassigned: List[str], fuel_price: float) -> dict:
    vmap = {v["id"]: v for v in vehicles}
    total_km = sum(r["distance_km"] for r in routes)
    total_cost = sum(r["cost_inr"] for r in routes)
    total_min = sum(r["duration_min"] for r in routes)
    used_vehicles = len([r for r in routes if r["stops"]])
    total_wt_cap = sum(vmap[r["vehicle_id"]]["weight_capacity_kg"] for r in routes if r["stops"]) or 1.0
    total_wt_load = sum(r["load_kg"] for r in routes if r["stops"])
    total_vol_cap = sum(vmap[r["vehicle_id"]]["volume_capacity_m3"] for r in routes if r["stops"]) or 1.0
    total_vol_load = sum(r["load_m3"] for r in routes if r["stops"])

    fuel_cost = 0.0
    for r in routes:
        if not r["stops"]:
            continue
        v = vmap[r["vehicle_id"]]
        if v.get("fuel_type") == "EV":
            fuel_cost += r["distance_km"] * 1.4
        else:
            liters = r["distance_km"] / max(v.get("mileage_km_per_l", 12.0), 1.0)
            fuel_cost += liters * fuel_price

    served = len(shipments) - len(unassigned)
    return {
        "total_distance_km": round(total_km, 2),
        "total_duration_min": round(total_min, 1),
        "total_cost_inr": round(total_cost, 2),
        "estimated_fuel_inr": round(fuel_cost, 2),
        "cost_per_delivery_inr": round(total_cost / max(served, 1), 2),
        "cost_per_km_inr": round(total_cost / max(total_km, 0.1), 2),
        "vehicles_deployed": used_vehicles,
        "served_count": served,
        "unassigned_count": len(unassigned),
        "weight_utilization_pct": round((total_wt_load / total_wt_cap) * 100, 1),
        "volume_utilization_pct": round((total_vol_load / total_vol_cap) * 100, 1),
    }


def solve_baseline_nearest_depot(
    depots: List[dict],
    vehicles: List[dict],
    shipments: List[dict],
    dist_km: List[List[float]],
    dur_min: List[List[float]],
    node_idx: Dict[str, int],
    fuel_price: float = 98.0,
) -> dict:
    """Simple manual-dispatch heuristic: assign each order to nearest active depot, then greedy nearest-neighbour."""
    t0 = time.perf_counter()
    active_depots = [d for d in depots if d.get("active", True)]
    avail_vehicles = [v for v in vehicles if v.get("available", True) and any(d["id"] == v["depot_id"] for d in active_depots)]

    by_depot: Dict[str, List[dict]] = {d["id"]: [] for d in active_depots}
    unassigned = []

    for s in shipments:
        if s.get("preferred_depot_id") and s["preferred_depot_id"] in by_depot:
            by_depot[s["preferred_depot_id"]].append(s)
        elif active_depots:
            nearest = min(active_depots, key=lambda d: dist_km[node_idx[d["id"]]][node_idx[s["id"]]])
            by_depot[nearest["id"]].append(s)
        else:
            unassigned.append(s["id"])

    routes = []
    for d in active_depots:
        pool = list(by_depot[d["id"]])
        d_vehicles = [v for v in avail_vehicles if v["depot_id"] == d["id"]]
        for v in d_vehicles:
            if not pool:
                break
            curr_idx = node_idx[d["id"]]
            curr_t = float(v.get("shift_start_min", 360))
            wt = 0.0
            vol = 0.0
            r_km = 0.0
            stops = []

            while pool:
                feasible = [
                    s for s in pool
                    if wt + s["weight_kg"] <= v["weight_capacity_kg"]
                    and vol + s["volume_m3"] <= v["volume_capacity_m3"]
                ]
                if not feasible:
                    break
                nxt = min(feasible, key=lambda s: dist_km[curr_idx][node_idx[s["id"]]])
                pool.remove(nxt)
                nxt_idx = node_idx[nxt["id"]]
                leg_km = dist_km[curr_idx][nxt_idx]
                leg_min = dur_min[curr_idx][nxt_idx]
                arr = max(curr_t + leg_min, float(nxt.get("tw_start_min", 0)))
                r_km += leg_km
                curr_t = arr + float(nxt.get("service_min", 10))
                wt += nxt["weight_kg"]
                vol += nxt["volume_m3"]
                stops.append({
                    "shipment_id": nxt["id"],
                    "customer_name": nxt["customer_name"],
                    "area": nxt.get("area", ""),
                    "lat": nxt["lat"],
                    "lon": nxt["lon"],
                    "weight_kg": nxt["weight_kg"],
                    "volume_m3": nxt["volume_m3"],
                    "priority": nxt.get("priority", "Normal"),
                    "arrival_min": round(arr, 1),
                    "tw_start_min": nxt.get("tw_start_min", 0),
                    "tw_end_min": nxt.get("tw_end_min", 1440),
                    "leg_km": round(leg_km, 2),
                })
                curr_idx = nxt_idx

            if stops:
                ret_km = dist_km[curr_idx][node_idx[d["id"]]]
                ret_min = dur_min[curr_idx][node_idx[d["id"]]]
                r_km += ret_km
                dur_total = (curr_t + ret_min) - float(v.get("shift_start_min", 360))
                cost = v["fixed_cost"] + r_km * v["cost_per_km"]
                routes.append({
                    "vehicle_id": v["id"],
                    "reg_number": v["reg_number"],
                    "category": v["category"],
                    "driver_name": v["driver_name"],
                    "driver_phone": v.get("driver_phone", ""),
                    "depot_id": d["id"],
                    "depot_name": d["name"],
                    "depot_lat": d["lat"],
                    "depot_lon": d["lon"],
                    "stops": stops,
                    "load_kg": round(wt, 1),
                    "load_m3": round(vol, 2),
                    "weight_util_pct": round((wt / v["weight_capacity_kg"]) * 100, 1),
                    "volume_util_pct": round((vol / v["volume_capacity_m3"]) * 100, 1),
                    "distance_km": round(r_km, 2),
                    "duration_min": round(dur_total, 1),
                    "cost_inr": round(cost, 2),
                    "reason": f"Baseline nearest-depot greedy assignment from {d['name']} ({len(stops)} stops, {round(r_km,1)} km).",
                })

        for leftover in pool:
            unassigned.append(leftover["id"])

    validation = validate_solution(depots, vehicles, shipments, routes, unassigned, dist_km, dur_min, node_idx, enforce_time_windows=False)
    metrics = _summarize_metrics(routes, vehicles, shipments, unassigned, fuel_price)
    return {
        "method": "baseline_nearest_depot_nn",
        "solver_status": "BASELINE_HEURISTIC",
        "compute_ms": round((time.perf_counter() - t0) * 1000, 1),
        "routes": routes,
        "unassigned_ids": unassigned,
        "metrics": metrics,
        "validation": validation,
    }


def solve_ortools_mdcvrp(
    depots: List[dict],
    vehicles: List[dict],
    shipments: List[dict],
    dist_km: List[List[float]],
    dur_min: List[List[float]],
    node_idx: Dict[str, int],
    objective_mode: str = "min_cost",
    time_limit_s: int = 5,
    fuel_price: float = 98.0,
    unassigned_penalty: float = 50000.0,
    enforce_time_windows: bool = True,
) -> dict:
    """
    True Multi-Depot Capacitated VRP using Google OR-Tools with:
    - Vehicle-specific start/end depots
    - Weight & volume capacity dimensions
    - Time window dimension with service times
    - Fixed vehicle deployment cost & variable cost/km
    - Priority-weighted disjunction penalties for unassigned shipments
    - Guided Local Search metaheuristic
    """
    t0 = time.perf_counter()
    profile = OBJECTIVE_PROFILES.get(objective_mode, OBJECTIVE_PROFILES["min_cost"])

    active_depots = [d for d in depots if d.get("active", True)]
    active_depot_ids = {d["id"] for d in active_depots}
    avail_vehicles = [v for v in vehicles if v.get("available", True) and v["depot_id"] in active_depot_ids]

    if not active_depots:
        return {"solver_status": "INFEASIBLE", "reason": "No active depots available.", "routes": [], "unassigned_ids": [s["id"] for s in shipments], "metrics": _summarize_metrics([], vehicles, shipments, [s["id"] for s in shipments], fuel_price), "validation": {"passed": False, "checks": []}}
    if not avail_vehicles:
        return {"solver_status": "INFEASIBLE", "reason": "No available vehicles assigned to active depots.", "routes": [], "unassigned_ids": [s["id"] for s in shipments], "metrics": _summarize_metrics([], vehicles, shipments, [s["id"] for s in shipments], fuel_price), "validation": {"passed": False, "checks": []}}
    if not shipments:
        return {"solver_status": "FEASIBLE", "reason": "No shipments to route.", "routes": [], "unassigned_ids": [], "metrics": _summarize_metrics([], vehicles, shipments, [], fuel_price), "validation": {"passed": True, "checks": []}}

    starts = [node_idx[v["depot_id"]] for v in avail_vehicles]
    ends = [node_idx[v["depot_id"]] for v in avail_vehicles]
    num_nodes = len(node_idx)
    num_vehicles = len(avail_vehicles)

    manager = pywrapcp.RoutingIndexManager(num_nodes, num_vehicles, starts, ends)
    routing = pywrapcp.RoutingModel(manager)

    # Per-vehicle arc cost combining variable cost/km, distance, and duration weights.
    for v_i, v in enumerate(avail_vehicles):
        def make_cost_cb(vehicle):
            def cb(from_index, to_index):
                fn = manager.IndexToNode(from_index)
                tn = manager.IndexToNode(to_index)
                d = dist_km[fn][tn]
                t = dur_min[fn][tn]
                cost_part = d * vehicle["cost_per_km"] * profile["cost_w"]
                dist_part = d * 12.0 * profile["dist_w"]
                time_part = t * 5.0 * profile["time_w"]
                return int(round((cost_part + dist_part + time_part) * 100))
            return cb

        cb_idx = routing.RegisterTransitCallback(make_cost_cb(v))
        routing.SetArcCostEvaluatorOfVehicle(cb_idx, v_i)
        routing.SetFixedCostOfVehicle(int(round(v["fixed_cost"] * 100 * max(profile["cost_w"], 0.25))), v_i)

    # Weight capacity dimension (grams/10 -> decigrams * 10 = integer kg*10)
    node_wt = [0] * num_nodes
    node_vol = [0] * num_nodes
    node_svc = [0] * num_nodes
    for s in shipments:
        idx = node_idx[s["id"]]
        node_wt[idx] = int(round(s["weight_kg"] * 10))
        node_vol[idx] = int(round(s["volume_m3"] * 100))
        node_svc[idx] = int(round(s.get("service_min", 12)))

    wt_cb = routing.RegisterUnaryTransitCallback(lambda idx: node_wt[manager.IndexToNode(idx)])
    routing.AddDimensionWithVehicleCapacity(
        wt_cb, 0, [int(round(v["weight_capacity_kg"] * 10)) for v in avail_vehicles], True, "Weight"
    )

    vol_cb = routing.RegisterUnaryTransitCallback(lambda idx: node_vol[manager.IndexToNode(idx)])
    routing.AddDimensionWithVehicleCapacity(
        vol_cb, 0, [int(round(v["volume_capacity_m3"] * 100)) for v in avail_vehicles], True, "Volume"
    )

    # Distance dimension for max_distance_km and optional workload balancing
    dist_cb = routing.RegisterTransitCallback(
        lambda fi, ti: int(round(dist_km[manager.IndexToNode(fi)][manager.IndexToNode(ti)] * 100))
    )
    max_d_cap = [int(round(v.get("max_distance_km", 250.0) * 100)) for v in avail_vehicles]
    routing.AddDimensionWithVehicleCapacity(dist_cb, 0, max_d_cap, True, "Distance")
    if profile["span_w"] > 0:
        dist_dim = routing.GetDimensionOrDie("Distance")
        dist_dim.SetGlobalSpanCostCoefficient(int(profile["span_w"]))

    # Time dimension (minutes * 10)
    time_cb = routing.RegisterTransitCallback(
        lambda fi, ti: int(round((dur_min[manager.IndexToNode(fi)][manager.IndexToNode(ti)] + node_svc[manager.IndexToNode(fi)]) * 10))
    )
    routing.AddDimension(time_cb, 1800, 14400, False, "Time")
    time_dim = routing.GetDimensionOrDie("Time")

    for v_i, v in enumerate(avail_vehicles):
        s_min = int(round(v.get("shift_start_min", 360) * 10))
        e_min = int(round(v.get("shift_end_min", 1140) * 10))
        time_dim.CumulVar(routing.Start(v_i)).SetRange(s_min, e_min)
        time_dim.CumulVar(routing.End(v_i)).SetRange(s_min, e_min)

    for s in shipments:
        n_idx = node_idx[s["id"]]
        r_idx = manager.NodeToIndex(n_idx)
        if enforce_time_windows:
            tw_s = int(round(s.get("tw_start_min", 420) * 10))
            tw_e = int(round(s.get("tw_end_min", 1140) * 10))
            time_dim.CumulVar(r_idx).SetRange(tw_s, tw_e)
        if s.get("preferred_depot_id"):
            allowed = [v_i for v_i, v in enumerate(avail_vehicles) if v["depot_id"] == s["preferred_depot_id"]]
            if allowed:
                routing.SetAllowedVehiclesForIndex(allowed, r_idx)

        mult = PRIORITY_PENALTY_MULT.get(s.get("priority", "Normal"), 1.0)
        if objective_mode == "priority_first":
            mult *= 2.0
        routing.AddDisjunction([r_idx], int(round(unassigned_penalty * 100 * mult)))

    # Prevent OR-Tools from routing through closed/inactive depot nodes
    depot_node_indices = {node_idx[d["id"]] for d in depots}
    used_start_nodes = set(starts)
    for d in depots:
        dn = node_idx[d["id"]]
        if dn not in used_start_nodes:
            routing.AddDisjunction([manager.NodeToIndex(dn)], 0)
    search_params = pywrapcp.DefaultRoutingSearchParameters()
    search_params.first_solution_strategy = routing_enums_pb2.FirstSolutionStrategy.PARALLEL_CHEAPEST_INSERTION
    search_params.local_search_metaheuristic = routing_enums_pb2.LocalSearchMetaheuristic.GUIDED_LOCAL_SEARCH
    search_params.time_limit.seconds = max(1, min(int(time_limit_s), 20))

    solution = routing.SolveWithParameters(search_params)
    compute_ms = round((time.perf_counter() - t0) * 1000, 1)

    if not solution:
        return {
            "method": "ortools_mdcvrp_gls",
            "solver_status": "INFEASIBLE",
            "reason": "Solver could not find a feasible plan within constraints and time limit. Try relaxing time windows or enabling more vehicles.",
            "compute_ms": compute_ms,
            "routes": [],
            "unassigned_ids": [s["id"] for s in shipments],
            "metrics": _summarize_metrics([], vehicles, shipments, [s["id"] for s in shipments], fuel_price),
            "validation": {"passed": False, "checks": []},
        }

    s_by_node = {node_idx[s["id"]]: s for s in shipments}
    d_by_id = {d["id"]: d for d in depots}
    routes = []
    served_ids = set()

    for v_i, v in enumerate(avail_vehicles):
        index = routing.Start(v_i)
        stops = []
        wt = 0.0
        vol = 0.0
        r_km = 0.0
        prev_node = manager.IndexToNode(index)
        d = d_by_id[v["depot_id"]]

        while not routing.IsEnd(index):
            next_index = solution.Value(routing.NextVar(index))
            next_node = manager.IndexToNode(next_index)
            leg_km = dist_km[prev_node][next_node]
            r_km += leg_km
            if next_node in s_by_node and next_node not in depot_node_indices:
                s = s_by_node[next_node]
                served_ids.add(s["id"])
                arr_min = solution.Min(time_dim.CumulVar(next_index)) / 10.0
                wt += s["weight_kg"]
                vol += s["volume_m3"]
                stops.append({
                    "shipment_id": s["id"],
                    "customer_name": s["customer_name"],
                    "area": s.get("area", ""),
                    "lat": s["lat"],
                    "lon": s["lon"],
                    "weight_kg": s["weight_kg"],
                    "volume_m3": s["volume_m3"],
                    "priority": s.get("priority", "Normal"),
                    "arrival_min": round(arr_min, 1),
                    "tw_start_min": s.get("tw_start_min", 0),
                    "tw_end_min": s.get("tw_end_min", 1440),
                    "leg_km": round(leg_km, 2),
                })
            prev_node = next_node
            index = next_index

        if stops:
            start_t = solution.Min(time_dim.CumulVar(routing.Start(v_i))) / 10.0
            end_t = solution.Min(time_dim.CumulVar(routing.End(v_i))) / 10.0
            cost = v["fixed_cost"] + r_km * v["cost_per_km"]
            routes.append({
                "vehicle_id": v["id"],
                "reg_number": v["reg_number"],
                "category": v["category"],
                "driver_name": v["driver_name"],
                "driver_phone": v.get("driver_phone", ""),
                "depot_id": d["id"],
                "depot_name": d["name"],
                "depot_lat": d["lat"],
                "depot_lon": d["lon"],
                "stops": stops,
                "load_kg": round(wt, 1),
                "load_m3": round(vol, 2),
                "weight_util_pct": round((wt / v["weight_capacity_kg"]) * 100, 1),
                "volume_util_pct": round((vol / v["volume_capacity_m3"]) * 100, 1),
                "distance_km": round(r_km, 2),
                "duration_min": round(max(end_t - start_t, 0.0), 1),
                "cost_inr": round(cost, 2),
                "reason": (
                    f"OR-Tools assigned {len(stops)} stops to {v['id']} ({v['category']}) from {d['name']} "
                    f"at {round((wt / v['weight_capacity_kg']) * 100, 1)}% weight / "
                    f"{round((vol / v['volume_capacity_m3']) * 100, 1)}% volume utilization "
                    f"(₹{round(cost, 0):,.0f}, {round(r_km, 1)} km)."
                ),
            })

    unassigned = [s["id"] for s in shipments if s["id"] not in served_ids]
    validation = validate_solution(
        depots, vehicles, shipments, routes, unassigned, dist_km, dur_min, node_idx, enforce_time_windows=enforce_time_windows
    )
    metrics = _summarize_metrics(routes, vehicles, shipments, unassigned, fuel_price)

    return {
        "method": "ortools_mdcvrp_gls",
        "objective_mode": objective_mode,
        "objective_label": profile["label"],
        "solver_status": "BEST_FOUND_WITHIN_TIME_LIMIT" if validation["passed"] else "FEASIBLE_WITH_WARNINGS",
        "compute_ms": compute_ms,
        "time_limit_s": time_limit_s,
        "routes": routes,
        "unassigned_ids": unassigned,
        "metrics": metrics,
        "validation": validation,
    }
