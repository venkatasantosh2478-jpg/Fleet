import io
import math
import platform
import time
import zipfile
from typing import Dict, List, Tuple
import psutil
import yaml
from ortools.constraint_solver import pywrapcp, routing_enums_pb2


def floor_euclidean(a: Tuple[float, float], b: Tuple[float, float]) -> int:
    """IFAC MIM 2025 MD-CVRP rule: 2D Euclidean distance rounded DOWN to integer."""
    return int(math.floor(math.hypot(a[0] - b[0], a[1] - b[1])))


def parse_vrp_text(content: str, fallback_name: str = "instance") -> dict:
    """Parses standard TSPLIB/CVRPLIB .vrp text with NODE_COORD_SECTION, DEMAND_SECTION, DEPOT_SECTION."""
    name = fallback_name
    capacity = 100
    coords: Dict[int, Tuple[float, float]] = {}
    demands: Dict[int, int] = {}
    depots: List[int] = []
    section = None

    for raw in content.splitlines():
        line = raw.strip()
        if not line:
            continue
        upper = line.upper()
        if upper.startswith("NAME"):
            name = line.split(":", 1)[-1].strip() if ":" in line else line.split()[-1]
            continue
        if upper.startswith("CAPACITY"):
            val = line.split(":", 1)[-1].strip() if ":" in line else line.split()[-1]
            capacity = int(float(val))
            continue
        if upper.startswith("NODE_COORD_SECTION"):
            section = "coords"
            continue
        if upper.startswith("DEMAND_SECTION"):
            section = "demands"
            continue
        if upper.startswith("DEPOT_SECTION"):
            section = "depots"
            continue
        if upper.startswith("EOF"):
            break

        parts = line.split()
        if section == "coords" and len(parts) >= 3:
            coords[int(parts[0])] = (float(parts[1]), float(parts[2]))
        elif section == "demands" and len(parts) >= 2:
            demands[int(parts[0])] = int(float(parts[1]))
        elif section == "depots":
            val = int(parts[0])
            if val == -1:
                section = None
            else:
                depots.append(val)

    if not coords:
        raise ValueError("No NODE_COORD_SECTION coordinates found in .vrp file.")
    if not depots:
        depots = [min(coords.keys())]
    return {"instance_id": name, "capacity": capacity, "coords": coords, "demands": demands, "depots": depots}


def parse_yaml_instance(content: str, fallback_name: str = "yaml_instance") -> dict:
    data = yaml.safe_load(content) or {}
    name = str(data.get("name") or data.get("instance_id") or fallback_name)
    capacity = int(data.get("capacity", 100))
    coords: Dict[int, Tuple[float, float]] = {}
    demands: Dict[int, int] = {}
    depots: List[int] = [int(d) for d in (data.get("depots") or [])]

    raw_coords = data.get("coordinates") or data.get("coords") or data.get("nodes") or {}
    if isinstance(raw_coords, dict):
        for k, v in raw_coords.items():
            nid = int(k)
            if isinstance(v, (list, tuple)) and len(v) >= 2:
                coords[nid] = (float(v[0]), float(v[1]))
            elif isinstance(v, dict):
                coords[nid] = (float(v["x"]), float(v["y"]))
                if "demand" in v:
                    demands[nid] = int(v["demand"])
    raw_demands = data.get("demands") or {}
    if isinstance(raw_demands, dict):
        for k, v in raw_demands.items():
            demands[int(k)] = int(v)

    if not depots and coords:
        depots = [min(coords.keys())]
    if not coords:
        raise ValueError("YAML instance missing coordinates/nodes.")
    return {"instance_id": name, "capacity": capacity, "coords": coords, "demands": demands, "depots": depots}


def solve_benchmark_instance(parsed: dict, time_limit_s: int = 3) -> dict:
    t0 = time.perf_counter()
    node_ids = sorted(parsed["coords"].keys())
    id_to_idx = {nid: i for i, nid in enumerate(node_ids)}
    depots = [d for d in parsed["depots"] if d in id_to_idx]
    customers = [nid for nid in node_ids if nid not in depots]
    cap = parsed["capacity"]
    n = len(node_ids)

    dist_mat = [[0] * n for _ in range(n)]
    for i in range(n):
        for j in range(n):
            if i != j:
                dist_mat[i][j] = floor_euclidean(parsed["coords"][node_ids[i]], parsed["coords"][node_ids[j]])

    # Baseline: nearest depot + nearest neighbour
    base_dist = 0
    base_routes = 0
    rem_by_dep: Dict[int, List[int]] = {d: [] for d in depots}
    for c in customers:
        nd = min(depots, key=lambda d: dist_mat[id_to_idx[d]][id_to_idx[c]])
        rem_by_dep[nd].append(c)
    for d, pool in rem_by_dep.items():
        while pool:
            curr = d
            load = 0
            r_stops = []
            while pool:
                fit = [c for c in pool if load + parsed["demands"].get(c, 0) <= cap]
                if not fit:
                    break
                nxt = min(fit, key=lambda c: dist_mat[id_to_idx[curr]][id_to_idx[c]])
                pool.remove(nxt)
                base_dist += dist_mat[id_to_idx[curr]][id_to_idx[nxt]]
                load += parsed["demands"].get(nxt, 0)
                r_stops.append(nxt)
                curr = nxt
            if r_stops:
                base_dist += dist_mat[id_to_idx[curr]][id_to_idx[d]]
                base_routes += 1
            else:
                break

    # Provide enough vehicles per depot
    veh_per_depot = max(2, math.ceil(len(customers) / max(len(depots), 1)))
    starts, ends, veh_depots = [], [], []
    for d in depots:
        for _ in range(veh_per_depot):
            starts.append(id_to_idx[d])
            ends.append(id_to_idx[d])
            veh_depots.append(d)

    manager = pywrapcp.RoutingIndexManager(n, len(starts), starts, ends)
    routing = pywrapcp.RoutingModel(manager)
    d_cb = routing.RegisterTransitCallback(lambda fi, ti: dist_mat[manager.IndexToNode(fi)][manager.IndexToNode(ti)])
    routing.SetArcCostEvaluatorOfAllVehicles(d_cb)
    dem_cb = routing.RegisterUnaryTransitCallback(lambda idx: parsed["demands"].get(node_ids[manager.IndexToNode(idx)], 0))
    routing.AddDimensionWithVehicleCapacity(dem_cb, 0, [cap] * len(starts), True, "Capacity")

    params = pywrapcp.DefaultRoutingSearchParameters()
    params.first_solution_strategy = routing_enums_pb2.FirstSolutionStrategy.PATH_CHEAPEST_ARC
    params.local_search_metaheuristic = routing_enums_pb2.LocalSearchMetaheuristic.GUIDED_LOCAL_SEARCH
    params.time_limit.seconds = max(1, min(int(time_limit_s), 15))
    sol = routing.SolveWithParameters(params)
    elapsed_s = round(time.perf_counter() - t0, 3)

    if not sol:
        return {"instance_id": parsed["instance_id"], "status": "INFEASIBLE", "error": "No feasible solution found.", "elapsed_s": elapsed_s}

    routes = []
    served = set()
    total_dist = 0
    total_load = 0
    for v_i in range(len(starts)):
        idx = routing.Start(v_i)
        d_id = veh_depots[v_i]
        stops = []
        r_dist = 0
        r_load = 0
        prev = manager.IndexToNode(idx)
        while not routing.IsEnd(idx):
            nxt_idx = sol.Value(routing.NextVar(idx))
            nxt = manager.IndexToNode(nxt_idx)
            r_dist += dist_mat[prev][nxt]
            nid = node_ids[nxt]
            if nid not in depots:
                stops.append(nid)
                served.add(nid)
                r_load += parsed["demands"].get(nid, 0)
            prev = nxt
            idx = nxt_idx
        if stops:
            routes.append({"depot": d_id, "stops": stops, "load": r_load, "distance": r_dist})
            total_dist += r_dist
            total_load += r_load

    util_pct = round((total_load / max(len(routes) * cap, 1)) * 100, 1)
    better_pct = round(((base_dist - total_dist) / max(base_dist, 1)) * 100, 2) if base_dist > 0 else 0.0
    bks = parsed.get("best_known")
    bks_gap_pct = round(((total_dist - bks) / max(bks, 1)) * 100, 2) if bks else None
    ram_gb = round(psutil.virtual_memory().total / (1024 ** 3), 1)
    cpu_info = platform.processor() or platform.machine()

    lines = [
        f"INSTANCE: {parsed['instance_id']}",
        f"STATUS: BEST_FOUND_WITHIN_TIME_LIMIT",
        f"CAPACITY: {cap}",
        f"TOTAL_CUSTOMERS: {len(customers)}",
        f"SERVED_CUSTOMERS: {len(served)}",
        f"VEHICLES_USED: {len(routes)}",
        f"TOTAL_DISTANCE: {total_dist}",
        f"BASELINE_DISTANCE: {base_dist}",
        f"IMPROVEMENT_PCT: {better_pct}%",
        f"CAPACITY_UTILIZATION_PCT: {util_pct}%",
        f"COMPUTE_TIME_SEC: {elapsed_s}",
        f"CPU: {cpu_info}",
        f"RAM_GB: {ram_gb}",
        "",
    ]
    for i, r in enumerate(routes, start=1):
        lines.append(f"Route #{i} (Depot {r['depot']}): {' '.join(map(str, r['stops']))} | load={r['load']}/{cap} | dist={r['distance']}")

    return {
        "instance_id": parsed["instance_id"],
        "status": "PASS" if len(served) == len(customers) else "PARTIAL",
        "capacity": cap,
        "customers": len(customers),
        "served": len(served),
        "coverage_pct": round((len(served) / max(len(customers), 1)) * 100, 1),
        "baseline_distance": base_dist,
        "total_distance": total_dist,
        "improvement_pct": better_pct,
        "best_known": bks,
        "bks_gap_pct": bks_gap_pct,
        "vehicles_used": len(routes),
        "capacity_util_pct": util_pct,
        "elapsed_s": elapsed_s,
        "routes": routes,
        "sol_filename": f"sol__{parsed['instance_id']}.txt",
        "sol_text": "\n".join(lines),
    }


def build_benchmark_zip(results: List[dict]) -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        for r in results:
            if r.get("sol_text"):
                zf.writestr(r["sol_filename"], r["sol_text"])
    return buf.getvalue()


SAMPLE_VRP_INSTANCES = [
    (
        "ifac_sample_2d_12c.vrp",
        """NAME : ifac_sample_2d_12c
CAPACITY : 40
NODE_COORD_SECTION
1 10 10
2 85 80
3 20 25
4 25 18
5 12 35
6 30 30
7 75 70
8 82 65
9 90 78
10 70 85
11 45 50
12 52 44
13 18 8
14 88 88
DEMAND_SECTION
1 0
2 0
3 10
4 12
5 8
6 14
7 11
8 9
9 13
10 7
11 15
12 10
13 12
14 8
DEPOT_SECTION
1
2
-1
EOF
""",
    ),
    (
        "ifac_sample_3d_10c.yaml",
        """name: ifac_sample_3d_10c
capacity: 35
depots: [1, 2, 3]
coordinates:
  1: [15, 20]
  2: [50, 50]
  3: [85, 25]
  4: [12, 28]
  5: [22, 16]
  6: [48, 60]
  7: [58, 46]
  8: [82, 18]
  9: [90, 32]
  10: [35, 38]
  11: [68, 36]
  12: [45, 72]
  13: [20, 42]
demands:
  1: 0
  2: 0
  3: 0
  4: 10
  5: 12
  6: 9
  7: 11
  8: 14
  9: 8
  10: 13
  11: 10
  12: 11
  13: 9
""",
    ),
]
