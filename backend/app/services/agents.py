from typing import Dict, List, Optional


def run_six_agents(
    depots: List[dict],
    vehicles: List[dict],
    shipments: List[dict],
    baseline: dict,
    optimized: dict,
    operating_days: int = 26,
    disruption_note: str = "",
) -> dict:
    """
    6 Deterministic Rule-Based AI Agents (Zero paid LLM required).
    All metrics strictly derived from actual backend solver & validation outputs.
    """
    bm = baseline.get("metrics", {})
    om = optimized.get("metrics", {})
    routes = optimized.get("routes", [])
    unassigned = optimized.get("unassigned_ids", [])
    val = optimized.get("validation", {})

    active_depots = [d for d in depots if d.get("active", True)]
    avail_vehicles = [v for v in vehicles if v.get("available", True)]

    km_saved = round(bm.get("total_distance_km", 0) - om.get("total_distance_km", 0), 2)
    cost_saved = round(bm.get("total_cost_inr", 0) - om.get("total_cost_inr", 0), 2)
    veh_saved = bm.get("vehicles_deployed", 0) - om.get("vehicles_deployed", 0)
    monthly_savings = round(cost_saved * operating_days, 0)
    pct_dist = round((km_saved / max(bm.get("total_distance_km", 1), 0.1)) * 100, 1)
    pct_cost = round((cost_saved / max(bm.get("total_cost_inr", 1), 0.1)) * 100, 1)

    # Risk detection
    risks = []
    for r in routes:
        if r["weight_util_pct"] >= 90 or r["volume_util_pct"] >= 90:
            risks.append({
                "level": "High",
                "entity": r["vehicle_id"],
                "reason": f"Near capacity limit ({r['weight_util_pct']}% wt / {r['volume_util_pct']}% vol).",
                "action": "Keep standby capacity or split largest stop if demand rises.",
            })
        elif r["weight_util_pct"] < 40 and len(r["stops"]) <= 2:
            risks.append({
                "level": "Medium",
                "entity": r["vehicle_id"],
                "reason": f"Underutilized ({r['weight_util_pct']}% weight, {len(r['stops'])} stops).",
                "action": "Consolidate onto a smaller category vehicle to lower fixed cost.",
            })
    if unassigned:
        risks.append({
            "level": "Critical",
            "entity": f"{len(unassigned)} unassigned",
            "reason": f"Unserved orders: {', '.join(unassigned[:5])}.",
            "action": "Enable additional vehicles, relax time windows, or re-open closed depot.",
        })
    if not val.get("passed", False):
        failed = [c["name"] for c in val.get("checks", []) if c["status"] == "FAIL"]
        risks.append({
            "level": "Critical",
            "entity": "Validator",
            "reason": f"Constraint audit failed: {', '.join(failed)}.",
            "action": "Inspect fleet capacity and time windows before dispatch.",
        })

    agents = [
        {
            "id": "agent_1_planning",
            "name": "Dispatch Planning Agent",
            "status": "COMPLETED",
            "output": f"Validated {len(depots)} depots ({len(active_depots)} active), {len(vehicles)} vehicles ({len(avail_vehicles)} available), and {len(shipments)} shipments.",
        },
        {
            "id": "agent_2_optimization",
            "name": "Fleet Optimization Agent",
            "status": optimized.get("solver_status", "UNKNOWN"),
            "output": f"Deployed {om.get('vehicles_deployed', 0)}/{len(avail_vehicles)} vehicles across {len(active_depots)} depot(s) via OR-Tools Guided Local Search ({optimized.get('compute_ms', 0)} ms).",
        },
        {
            "id": "agent_3_disruption",
            "name": "Disruption Response Agent",
            "status": "ACTIVE" if disruption_note else "STANDBY",
            "output": disruption_note or "No active disruption simulated. Baseline and optimized plans are synced.",
        },
        {
            "id": "agent_4_cost",
            "name": "Cost Intelligence Agent",
            "status": "COMPLETED",
            "output": (
                f"Daily cost ₹{om.get('total_cost_inr', 0):,.0f} vs baseline ₹{bm.get('total_cost_inr', 0):,.0f} "
                f"(Δ ₹{cost_saved:,.0f}/day, {pct_cost}% | Est. ₹{monthly_savings:,.0f}/mo over {operating_days} days)."
            ),
        },
        {
            "id": "agent_5_risk",
            "name": "Logistics Risk Agent",
            "status": "ALERT" if any(r["level"] in ("Critical", "High") for r in risks) else "CLEAR",
            "output": f"Detected {len(risks)} operational risk item(s): {risks[0]['reason'] if risks else 'All routes within safe operating margins.'}",
        },
        {
            "id": "agent_6_executive",
            "name": "Executive Insights Agent",
            "status": "COMPLETED",
            "output": (
                f"Distance changed by {km_saved:+.1f} km ({pct_dist:+.1f}%), vehicles delta {veh_saved:+d}, "
                f"avg weight util {om.get('weight_utilization_pct', 0)}%, validator {'PASS' if val.get('passed') else 'FAIL'}."
            ),
        },
    ]

    return {
        "agents": agents,
        "risks": risks,
        "comparison": {
            "km_saved": km_saved,
            "pct_dist_saved": pct_dist,
            "cost_saved_inr": cost_saved,
            "pct_cost_saved": pct_cost,
            "vehicles_saved": veh_saved,
            "monthly_projected_savings_inr": monthly_savings,
        },
    }


def answer_copilot_question(
    question: str,
    depots: List[dict],
    vehicles: List[dict],
    shipments: List[dict],
    latest_result: Optional[dict],
) -> dict:
    q = (question or "").strip().lower()
    if not latest_result or not latest_result.get("optimized"):
        return {
            "answer": "No optimization run is stored yet. Click 'Optimize Fleet' first so I can answer using real solver metrics.",
            "evidence": {},
        }

    opt = latest_result["optimized"]
    base = latest_result["baseline"]
    routes = opt.get("routes", [])
    om = opt.get("metrics", {})
    bm = base.get("metrics", {})
    unassigned = opt.get("unassigned_ids", [])

    if "underutil" in q or "idle" in q or "empty" in q:
        if not routes:
            return {"answer": "No vehicles are currently deployed.", "evidence": {}}
        low = min(routes, key=lambda r: r["weight_util_pct"])
        return {
            "answer": f"Most underutilized deployed vehicle is {low['vehicle_id']} ({low['category']}, {low['depot_name']}) at {low['weight_util_pct']}% weight / {low['volume_util_pct']}% volume with {len(low['stops'])} stops ({low['distance_km']} km).",
            "evidence": {"vehicle_id": low["vehicle_id"], "weight_util_pct": low["weight_util_pct"], "stops": len(low["stops"])},
        }

    if "save" in q or "money" in q or "cost" in q or "rupee" in q or "fuel" in q:
        saved = round(bm.get("total_cost_inr", 0) - om.get("total_cost_inr", 0), 2)
        km_s = round(bm.get("total_distance_km", 0) - om.get("total_distance_km", 0), 2)
        return {
            "answer": (
                f"Against the nearest-depot greedy baseline (₹{bm.get('total_cost_inr', 0):,.2f}, {bm.get('total_distance_km', 0)} km), "
                f"OR-Tools achieved ₹{om.get('total_cost_inr', 0):,.2f} ({om.get('total_distance_km', 0)} km) — "
                f"a delta of ₹{saved:,.2f} and {km_s} km per dispatch cycle (estimated fuel: ₹{om.get('estimated_fuel_inr', 0):,.2f})."
            ),
            "evidence": {"baseline_cost": bm.get("total_cost_inr"), "optimized_cost": om.get("total_cost_inr"), "saved_inr": saved},
        }

    if "unassigned" in q or "risk" in q or "late" in q or "fail" in q:
        if not unassigned:
            return {
                "answer": f"0 shipments are unassigned in the latest run ({om.get('served_count', 0)} served). Validator status: {'PASS' if opt.get('validation', {}).get('passed') else 'FAIL'}.",
                "evidence": {"unassigned_count": 0},
            }
        return {
            "answer": f"{len(unassigned)} shipment(s) are unassigned: {', '.join(unassigned)}. Likely causes: insufficient vehicle capacity, tight time windows, or closed depot.",
            "evidence": {"unassigned_ids": unassigned},
        }

    if "depot" in q or "workload" in q or "busiest" in q:
        counts: Dict[str, int] = {}
        for r in routes:
            counts[r["depot_name"]] = counts.get(r["depot_name"], 0) + len(r["stops"])
        if not counts:
            return {"answer": "No depot assignments exist yet.", "evidence": {}}
        top_d = max(counts, key=counts.get)
        summary = ", ".join(f"{k}: {v} stops" for k, v in counts.items())
        return {
            "answer": f"Highest workload depot is {top_d} ({counts[top_d]} stops). Full split: {summary}.",
            "evidence": counts,
        }

    # Check if user references a specific shipment id like SH-104
    for s in shipments:
        if s["id"].lower() in q:
            for r in routes:
                for idx, st in enumerate(r["stops"], start=1):
                    if st["shipment_id"].lower() == s["id"].lower():
                        return {
                            "answer": (
                                f"{s['id']} ({s['customer_name']}, {s['weight_kg']} kg, {s['priority']}) is assigned to "
                                f"vehicle {r['vehicle_id']} from {r['depot_name']} as stop #{idx} "
                                f"(leg {st['leg_km']} km, est. arrival {_fmt_min(st['arrival_min'])})."
                            ),
                            "evidence": {"shipment_id": s["id"], "vehicle_id": r["vehicle_id"], "depot": r["depot_name"], "stop_order": idx},
                        }
            return {
                "answer": f"{s['id']} is currently {'unassigned' if s['id'] in unassigned else 'not present in the active routes'}.",
                "evidence": {"shipment_id": s["id"]},
            }

    return {
        "answer": (
            f"Latest run status: {opt.get('solver_status')} | {om.get('vehicles_deployed', 0)} vehicles serving {om.get('served_count', 0)}/{len(shipments)} orders | "
            f"{om.get('total_distance_km', 0)} km | ₹{om.get('total_cost_inr', 0):,.0f} | "
            f"Validator: {'PASS' if opt.get('validation', {}).get('passed') else 'FAIL'}. "
            f"Try asking about underutilized vehicles, savings, unassigned orders, depots, or a specific ID like SH-104."
        ),
        "evidence": om,
    }


def _fmt_min(m: float) -> str:
    h = int(m // 60) % 24
    mm = int(m % 60)
    return f"{h:02d}:{mm:02d}"
