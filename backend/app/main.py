import io
import json
import uuid
from typing import List, Optional
import pandas as pd
from fastapi import Depends, FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from .database import Base, SessionLocal, engine, get_db
from .models import CostConfig, Depot, LoadListing, Mechanic, OptimizationRun, RoadAlert, Shipment, TripSettlement, TruckAgent, Vehicle
from .seed import seed_demo_data, seed_marketplace_data
from .services.agents import answer_copilot_question, run_six_agents
from .services.benchmark import (
    SAMPLE_VRP_INSTANCES,
    build_benchmark_zip,
    parse_vrp_text,
    parse_yaml_instance,
    solve_benchmark_instance,
)
from .services.reports import build_driver_sheets
from .services.routing_matrix import fetch_route_geometry, get_distance_time_matrix, haversine_km
from .services.solver import (
    OBJECTIVE_PROFILES,
    solve_baseline_nearest_depot,
    solve_ortools_mdcvrp,
)

Base.metadata.create_all(bind=engine)
with engine.connect() as _conn:
    for _sql in (
        "ALTER TABLE shipments ADD COLUMN return_weight_kg FLOAT NOT NULL DEFAULT 0.0",
        "ALTER TABLE shipments ADD COLUMN return_volume_m3 FLOAT NOT NULL DEFAULT 0.0",
        "ALTER TABLE shipments ADD COLUMN locked BOOLEAN NOT NULL DEFAULT 0",
        "ALTER TABLE depots ADD COLUMN stock_kg FLOAT NOT NULL DEFAULT 25000.0",
    ):
        try:
            _conn.exec_driver_sql(_sql)
            _conn.commit()
        except Exception:
            pass
with SessionLocal() as _db:
    seed_demo_data(_db, reset=False)
    seed_marketplace_data(_db, reset=False)
    if _db.query(Mechanic).count() == 0:
        for _m in [
            ("MEC-1", "Sri Balaji Diesel Works (SAMPLE)", "Autonagar", "LCV / Heavy Engine & Tow", "9848091001"),
            ("MEC-2", "NH-16 Highway Tyre & Rescue (SAMPLE)", "Anandapuram", "Punctures / 24x7 Roadside", "9949092002"),
            ("MEC-3", "Gajuwaka Auto Electricals (SAMPLE)", "Gajuwaka", "Battery / EV / Starter", "9701093003"),
            ("MEC-4", "Madhurawada QuickFix (SAMPLE)", "Madhurawada", "Mini Truck / Brake / Clutch", "9866094004"),
        ]:
            _db.add(Mechanic(id=_m[0], name=_m[1], area=_m[2], specialty=_m[3], phone=_m[4], consent_shared=True, is_demo=True))
    if _db.query(RoadAlert).count() == 0:
        _db.add(RoadAlert(id="ALR-1", title="Slow traffic near flyover work (SAMPLE)", area="NAD Junction", severity="High", reported_by="V-01 Ramesh", confirmations=3, approved=True))
        _db.add(RoadAlert(id="ALR-2", title="Market waterlogging lane blocked (SAMPLE)", area="Jagadamba", severity="Medium", reported_by="V-04 Mahesh", confirmations=1, approved=False))
    _db.commit()

app = FastAPI(title="FleetMind AI — MD-CVRP Optimization API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _to_dict(obj):
    return {c.name: getattr(obj, c.name) for c in obj.__table__.columns}


class DepotIn(BaseModel):
    id: str
    name: str
    area: str = "Visakhapatnam"
    address: str = ""
    lat: float
    lon: float
    operating_hours: str = "06:00-22:00"
    max_loading_vehicles: int = 6
    operating_cost: float = 0.0
    active: bool = True


class VehicleIn(BaseModel):
    id: str
    reg_number: str
    category: str = "LCV"
    depot_id: str
    weight_capacity_kg: float = 1000.0
    volume_capacity_m3: float = 8.0
    cost_per_km: float = 14.0
    fixed_cost: float = 450.0
    mileage_km_per_l: float = 14.0
    fuel_type: str = "Diesel"
    driver_name: str = "Driver"
    driver_phone: str = ""
    shift_start_min: int = 360
    shift_end_min: int = 1140
    max_distance_km: float = 220.0
    available: bool = True


class ShipmentIn(BaseModel):
    id: str
    customer_name: str
    area: str = "Visakhapatnam"
    address: str = ""
    lat: float
    lon: float
    weight_kg: float = 50.0
    volume_m3: float = 0.5
    packages: int = 1
    priority: str = "Normal"
    tw_start_min: int = 420
    tw_end_min: int = 1140
    service_min: int = 12
    preferred_depot_id: Optional[str] = None


class CostConfigIn(BaseModel):
    fuel_price_per_l: float = 98.0
    operating_days_per_month: int = 26
    avg_speed_kmph: float = 28.0
    unassigned_penalty: float = 50000.0
    solver_time_limit_s: int = 5


class OptimizeRequest(BaseModel):
    objective_mode: str = "min_cost"
    time_limit_s: int = 5
    prefer_osrm: bool = True
    enforce_time_windows: bool = True
    label: str = "Vizag MD-CVRP Run"


class SimulateRequest(BaseModel):
    scenario_type: str  # breakdown | depot_closure | urgent_order | demand_surge
    target_id: Optional[str] = None
    surge_pct: float = 25.0
    urgent_shipment: Optional[ShipmentIn] = None
    objective_mode: str = "min_cost"
    prefer_osrm: bool = True
    time_limit_s: int = 5


class CopilotRequest(BaseModel):
    question: str


def _execute_plan(
    depots: List[dict],
    vehicles: List[dict],
    shipments: List[dict],
    cfg: dict,
    objective_mode: str = "min_cost",
    time_limit_s: int = 5,
    prefer_osrm: bool = True,
    enforce_time_windows: bool = True,
    disruption_note: str = "",
) -> dict:
    ordered_nodes = [(d["id"], d["lat"], d["lon"]) for d in depots] + [
        (s["id"], s["lat"], s["lon"]) for s in shipments
    ]
    node_idx = {nid: i for i, (nid, _, _) in enumerate(ordered_nodes)}
    coords = [(lat, lon) for _, lat, lon in ordered_nodes]

    dist_km, dur_min, dist_source = get_distance_time_matrix(
        coords, avg_speed_kmph=cfg["avg_speed_kmph"], prefer_osrm=prefer_osrm
    )

    baseline = solve_baseline_nearest_depot(
        depots, vehicles, shipments, dist_km, dur_min, node_idx, fuel_price=cfg["fuel_price_per_l"]
    )
    optimized = solve_ortools_mdcvrp(
        depots,
        vehicles,
        shipments,
        dist_km,
        dur_min,
        node_idx,
        objective_mode=objective_mode,
        time_limit_s=time_limit_s,
        fuel_price=cfg["fuel_price_per_l"],
        unassigned_penalty=cfg["unassigned_penalty"],
        enforce_time_windows=enforce_time_windows,
    )

    # Attach polyline geometries (cached OSRM or straight-line fallback)
    for group in (baseline["routes"], optimized["routes"]):
        for rt in group:
            pts = [(rt["depot_lat"], rt["depot_lon"])] + [(st["lat"], st["lon"]) for st in rt["stops"]] + [(rt["depot_lat"], rt["depot_lon"])]
            if prefer_osrm and len(pts) <= 25:
                rt["polyline"] = fetch_route_geometry(pts)
            else:
                rt["polyline"] = [[p[0], p[1]] for p in pts]

    agents_out = run_six_agents(
        depots, vehicles, shipments, baseline, optimized,
        operating_days=cfg["operating_days_per_month"],
        disruption_note=disruption_note,
    )
    driver_sheets = build_driver_sheets(optimized["routes"])

    return {
        "distance_source": dist_source,
        "objective_mode": objective_mode,
        "objective_profiles": OBJECTIVE_PROFILES,
        "baseline": baseline,
        "optimized": optimized,
        "agents": agents_out["agents"],
        "risks": agents_out["risks"],
        "comparison": agents_out["comparison"],
        "driver_sheets": driver_sheets,
        "cost_config": cfg,
        "is_demo_data": True,
    }


@app.get("/")
def root():
    return {"ok": True, "service": "FleetMind AI MD-CVRP", "health": "/api/health", "docs": "/docs"}


@app.get("/api/health")
def health():
    return {"ok": True, "service": "FleetMind AI MD-CVRP"}


@app.get("/api/state")
def get_state(db: Session = Depends(get_db)):
    depots = [_to_dict(d) for d in db.query(Depot).all()]
    vehicles = [_to_dict(v) for v in db.query(Vehicle).all()]
    shipments = [_to_dict(s) for s in db.query(Shipment).all()]
    cfg_row = db.query(CostConfig).first()
    cfg = _to_dict(cfg_row) if cfg_row else CostConfigIn().model_dump()
    last_run = db.query(OptimizationRun).order_by(OptimizationRun.created_at.desc()).first()
    latest = json.loads(last_run.result_json) if last_run else None
    runs = [
        {
            "id": r.id,
            "label": r.label,
            "objective_mode": r.objective_mode,
            "scenario_type": r.scenario_type,
            "scenario_note": r.scenario_note,
            "distance_source": r.distance_source,
            "solver_status": r.solver_status,
            "validation_passed": r.validation_passed,
            "created_at": r.created_at.isoformat() if r.created_at else "",
        }
        for r in db.query(OptimizationRun).order_by(OptimizationRun.created_at.desc()).limit(10).all()
    ]
    return {
        "depots": depots,
        "vehicles": vehicles,
        "shipments": shipments,
        "cost_config": cfg,
        "latest_run": latest,
        "runs": runs,
        "objective_profiles": OBJECTIVE_PROFILES,
    }


@app.post("/api/demo/reset")
def reset_demo(db: Session = Depends(get_db)):
    counts = seed_demo_data(db, reset=True)
    return {"ok": True, "message": "Loaded Vizag DEMO dataset (SAMPLE).", "counts": counts}


@app.post("/api/depots")
def upsert_depot(payload: DepotIn, db: Session = Depends(get_db)):
    row = db.query(Depot).filter_by(id=payload.id).first()
    if row:
        for k, v in payload.model_dump().items():
            setattr(row, k, v)
        row.is_demo = False
    else:
        db.add(Depot(**payload.model_dump(), is_demo=False))
    db.commit()
    return {"ok": True, "depots": [_to_dict(d) for d in db.query(Depot).all()]}


@app.delete("/api/depots/{depot_id}")
def delete_depot(depot_id: str, db: Session = Depends(get_db)):
    row = db.query(Depot).filter_by(id=depot_id).first()
    if not row:
        raise HTTPException(404, "Depot not found.")
    db.delete(row)
    db.commit()
    return {"ok": True}


@app.post("/api/vehicles")
def upsert_vehicle(payload: VehicleIn, db: Session = Depends(get_db)):
    row = db.query(Vehicle).filter_by(id=payload.id).first()
    if row:
        for k, v in payload.model_dump().items():
            setattr(row, k, v)
        row.is_demo = False
    else:
        db.add(Vehicle(**payload.model_dump(), is_demo=False))
    db.commit()
    return {"ok": True, "vehicles": [_to_dict(v) for v in db.query(Vehicle).all()]}


@app.delete("/api/vehicles/{vehicle_id}")
def delete_vehicle(vehicle_id: str, db: Session = Depends(get_db)):
    row = db.query(Vehicle).filter_by(id=vehicle_id).first()
    if not row:
        raise HTTPException(404, "Vehicle not found.")
    db.delete(row)
    db.commit()
    return {"ok": True}


@app.post("/api/shipments")
def upsert_shipment(payload: ShipmentIn, db: Session = Depends(get_db)):
    row = db.query(Shipment).filter_by(id=payload.id).first()
    if row:
        for k, v in payload.model_dump().items():
            setattr(row, k, v)
        row.is_demo = False
    else:
        db.add(Shipment(**payload.model_dump(), status="Pending", is_demo=False))
    db.commit()
    return {"ok": True, "shipments": [_to_dict(s) for s in db.query(Shipment).all()]}


@app.delete("/api/shipments/{shipment_id}")
def delete_shipment(shipment_id: str, db: Session = Depends(get_db)):
    row = db.query(Shipment).filter_by(id=shipment_id).first()
    if not row:
        raise HTTPException(404, "Shipment not found.")
    db.delete(row)
    db.commit()
    return {"ok": True}


@app.post("/api/shipments/upload")
async def upload_shipments_csv(file: UploadFile = File(...), db: Session = Depends(get_db)):
    raw = await file.read()
    fname = (file.filename or "").lower()
    try:
        df = pd.read_excel(io.BytesIO(raw)) if fname.endswith((".xlsx", ".xls")) else pd.read_csv(io.BytesIO(raw))
    except Exception as exc:
        raise HTTPException(400, f"Could not parse file: {exc}")

    df.columns = [str(c).strip().lower() for c in df.columns]
    errors = []
    added = 0
    seen_ids = set()

    for idx, row in df.iterrows():
        sid = str(row.get("id") or row.get("shipment_id") or f"CSV-{idx + 1:03d}").strip()
        if sid in seen_ids:
            errors.append(f"Row {idx + 2}: Duplicate shipment ID '{sid}' skipped.")
            continue
        try:
            lat = float(row["lat"])
            lon = float(row["lon"])
            wt = float(row.get("weight_kg", row.get("demand", 50)))
        except Exception:
            errors.append(f"Row {idx + 2}: Invalid or missing lat/lon/weight_kg.")
            continue
        if wt <= 0:
            errors.append(f"Row {idx + 2}: Demand/weight must be > 0.")
            continue
        seen_ids.add(sid)
        cname = str(row.get("customer_name") or row.get("customer") or sid).strip()
        vol = float(row.get("volume_m3", round(wt * 0.0065, 2)))
        area = str(row.get("area") or "Vizag").strip()
        prio = str(row.get("priority") or "Normal").strip().title()
        if prio not in ("Critical", "High", "Normal", "Low"):
            prio = "Normal"
        existing = db.query(Shipment).filter_by(id=sid).first()
        if existing:
            existing.customer_name = cname
            existing.lat = lat
            existing.lon = lon
            existing.weight_kg = wt
            existing.volume_m3 = vol
            existing.area = area
            existing.priority = prio
            existing.is_demo = False
        else:
            db.add(Shipment(id=sid, customer_name=cname, area=area, lat=lat, lon=lon, weight_kg=wt, volume_m3=vol, priority=prio, is_demo=False))
        added += 1

    db.commit()
    return {"ok": True, "imported": added, "errors": errors, "total_shipments": db.query(Shipment).count()}


@app.post("/api/config")
def update_config(payload: CostConfigIn, db: Session = Depends(get_db)):
    row = db.query(CostConfig).first()
    if not row:
        row = CostConfig(id=1, **payload.model_dump())
        db.add(row)
    else:
        for k, v in payload.model_dump().items():
            setattr(row, k, v)
    db.commit()
    return {"ok": True, "cost_config": _to_dict(row)}


@app.post("/api/optimize")
def run_optimize(payload: OptimizeRequest, db: Session = Depends(get_db)):
    depots = [_to_dict(d) for d in db.query(Depot).all()]
    vehicles = [_to_dict(v) for v in db.query(Vehicle).all()]
    shipments = [_to_dict(s) for s in db.query(Shipment).all()]
    cfg_row = db.query(CostConfig).first()
    cfg = _to_dict(cfg_row) if cfg_row else CostConfigIn().model_dump()

    result = _execute_plan(
        depots, vehicles, shipments, cfg,
        objective_mode=payload.objective_mode,
        time_limit_s=payload.time_limit_s,
        prefer_osrm=payload.prefer_osrm,
        enforce_time_windows=payload.enforce_time_windows,
    )

    run_id = "run_" + uuid.uuid4().hex[:8]
    result["run_id"] = run_id
    db.add(
        OptimizationRun(
            id=run_id,
            label=payload.label,
            objective_mode=payload.objective_mode,
            scenario_type="standard",
            scenario_note="Standard multi-depot optimization run",
            distance_source=result["distance_source"],
            solver_status=result["optimized"]["solver_status"],
            validation_passed=result["optimized"]["validation"]["passed"],
            input_snapshot_json=json.dumps({"depots": len(depots), "vehicles": len(vehicles), "shipments": len(shipments)}),
            result_json=json.dumps(result),
        )
    )
    db.commit()
    return result


@app.post("/api/simulate")
def simulate_disruption(payload: SimulateRequest, db: Session = Depends(get_db)):
    depots = [_to_dict(d) for d in db.query(Depot).all()]
    vehicles = [_to_dict(v) for v in db.query(Vehicle).all()]
    shipments = [_to_dict(s) for s in db.query(Shipment).all()]
    cfg_row = db.query(CostConfig).first()
    cfg = _to_dict(cfg_row) if cfg_row else CostConfigIn().model_dump()

    # Run on in-memory copies so original DB records remain untouched.
    note = ""
    if payload.scenario_type == "breakdown" and payload.target_id:
        for v in vehicles:
            if v["id"] == payload.target_id:
                v["available"] = False
        note = f"Vehicle breakdown simulated: {payload.target_id} marked unavailable; remaining fleet re-optimized."
    elif payload.scenario_type == "depot_closure" and payload.target_id:
        for d in depots:
            if d["id"] == payload.target_id:
                d["active"] = False
        note = f"Depot closure simulated: {payload.target_id} offline; deliveries redistributed across open depots."
    elif payload.scenario_type == "demand_surge":
        mult = 1.0 + (payload.surge_pct / 100.0)
        for s in shipments:
            s["weight_kg"] = round(s["weight_kg"] * mult, 1)
            s["volume_m3"] = round(s["volume_m3"] * mult, 2)
        note = f"Demand surge simulated: all shipment weights & volumes increased by +{payload.surge_pct:.0f}%."
    elif payload.scenario_type == "urgent_order":
        urg = (
            payload.urgent_shipment.model_dump()
            if payload.urgent_shipment
            else {
                "id": "SH-URGENT",
                "customer_name": "KGH Emergency Medical Drop (SAMPLE)",
                "area": "Maharanipeta",
                "address": "KGH Road, Vizag",
                "lat": 17.7058,
                "lon": 83.3046,
                "weight_kg": 110.0,
                "volume_m3": 0.7,
                "packages": 4,
                "priority": "Critical",
                "tw_start_min": 420,
                "tw_end_min": 660,
                "service_min": 10,
                "preferred_depot_id": None,
            }
        )
        shipments.append(urg)
        note = f"Urgent Critical order inserted: {urg['id']} ({urg['customer_name']}, {urg['weight_kg']} kg)."
    else:
        raise HTTPException(400, "Unsupported simulation scenario.")

    result = _execute_plan(
        depots, vehicles, shipments, cfg,
        objective_mode=payload.objective_mode,
        time_limit_s=payload.time_limit_s,
        prefer_osrm=payload.prefer_osrm,
        enforce_time_windows=True,
        disruption_note=note,
    )
    result["scenario_type"] = payload.scenario_type
    result["scenario_note"] = note
    return result


@app.post("/api/copilot")
def copilot_ask(payload: CopilotRequest, db: Session = Depends(get_db)):
    depots = [_to_dict(d) for d in db.query(Depot).all()]
    vehicles = [_to_dict(v) for v in db.query(Vehicle).all()]
    shipments = [_to_dict(s) for s in db.query(Shipment).all()]
    last_run = db.query(OptimizationRun).order_by(OptimizationRun.created_at.desc()).first()
    latest = json.loads(last_run.result_json) if last_run else None
    return answer_copilot_question(payload.question, depots, vehicles, shipments, latest)


@app.post("/api/benchmark/samples")
def run_benchmark_samples():
    results = []
    for fname, content in SAMPLE_VRP_INSTANCES:
        try:
            parsed = parse_yaml_instance(content, fname) if fname.endswith(".yaml") else parse_vrp_text(content, fname)
            results.append(solve_benchmark_instance(parsed, time_limit_s=2))
        except Exception as exc:
            results.append({"instance_id": fname, "status": "ERROR", "error": str(exc)})
    return {"results": results, "note": "SAMPLE IFAC-format instances (2D Euclidean floor-rounded)."}


@app.post("/api/benchmark/upload")
async def run_benchmark_upload(files: List[UploadFile] = File(...)):
    results = []
    for f in files:
        try:
            text = (await f.read()).decode("utf-8", errors="replace")
            name = f.filename or "instance"
            parsed = parse_yaml_instance(text, name) if name.lower().endswith((".yaml", ".yml")) else parse_vrp_text(text, name)
            results.append(solve_benchmark_instance(parsed, time_limit_s=3))
        except Exception as exc:
            results.append({"instance_id": f.filename or "unknown", "status": "ERROR", "error": str(exc)})
    return {"results": results}


@app.post("/api/benchmark/export-zip")
def export_benchmark_zip(payload: dict):
    results = payload.get("results") or []
    zbytes = build_benchmark_zip(results)
    return StreamingResponse(
        io.BytesIO(zbytes),
        media_type="application/zip",
        headers={"Content-Disposition": "attachment; filename=fleetmind_ifac_solutions.zip"},
    )


# ---------------------------------------------------------------------------
# AGENT HUB: RETURN-LOAD SHARE, BUYER-SELLER BULK, & BREAKDOWN SOS RESCUE
# ---------------------------------------------------------------------------
class AgentIn(BaseModel):
    company_name: str
    owner_name: str
    phone: str
    city: str
    office_address: str = ""
    lat: float = 17.7041
    lon: float = 83.2089
    vehicle_category: str = "LCV"
    available_kg: float = 1000.0
    rate_per_km: float = 16.0
    status: str = "Idle"
    corridor: str = "Vizag Local"


class ListingIn(BaseModel):
    listing_type: str  # agent_share | buyer_bulk | sos_transfer
    title: str
    requester_name: str
    phone: str
    origin_city: str
    dest_city: str
    origin_lat: float = 17.7041
    origin_lon: float = 83.2089
    weight_kg: float = 500.0
    offered_inr: float = 0.0
    notes: str = ""


class SosRequest(BaseModel):
    breakdown_lat: float = 17.7100
    breakdown_lon: float = 83.2600
    load_kg: float = 400.0
    location_note: str = "Near NAD Junction, Vizag"
    exclude_vehicle_id: Optional[str] = None


@app.get("/api/marketplace")
def get_marketplace(db: Session = Depends(get_db)):
    agents = [_to_dict(a) for a in db.query(TruckAgent).all()]
    listings = [_to_dict(l) for l in db.query(LoadListing).all()]
    return {"agents": agents, "listings": listings}


@app.post("/api/marketplace/agents")
def register_agent(payload: AgentIn, db: Session = Depends(get_db)):
    aid = f"AG-{uuid.uuid4().hex[:5].upper()}"
    db.add(TruckAgent(id=aid, **payload.model_dump(), is_demo=False))
    db.commit()
    return {"ok": True, "id": aid, "agents": [_to_dict(a) for a in db.query(TruckAgent).all()]}


@app.post("/api/marketplace/listings")
def create_listing(payload: ListingIn, db: Session = Depends(get_db)):
    lid = f"LD-{uuid.uuid4().hex[:5].upper()}"
    db.add(LoadListing(id=lid, **payload.model_dump(), status="Open", is_demo=False))
    db.commit()
    return {"ok": True, "id": lid, "listings": [_to_dict(l) for l in db.query(LoadListing).all()]}


@app.post("/api/marketplace/listings/{listing_id}/match")
def match_listing(listing_id: str, payload: dict, db: Session = Depends(get_db)):
    row = db.query(LoadListing).filter_by(id=listing_id).first()
    if not row:
        raise HTTPException(404, "Listing not found.")
    row.status = "Matched"
    row.matched_agent_id = payload.get("agent_id", "")
    db.commit()
    return {"ok": True}


@app.post("/api/marketplace/listings/{listing_id}/convert")
def convert_listing_to_shipment(listing_id: str, db: Session = Depends(get_db)):
    row = db.query(LoadListing).filter_by(id=listing_id).first()
    if not row:
        raise HTTPException(404, "Listing not found.")
    sid = f"BLK-{row.id.replace('LD-', '')}"
    if not db.query(Shipment).filter_by(id=sid).first():
        db.add(
            Shipment(
                id=sid,
                customer_name=f"{row.title} ({row.requester_name})",
                area=row.dest_city,
                address=f"{row.origin_city} -> {row.dest_city}",
                lat=row.origin_lat,
                lon=row.origin_lon,
                weight_kg=row.weight_kg,
                volume_m3=round(max(0.5, row.weight_kg * 0.0065), 2),
                packages=max(1, round(row.weight_kg / 25)),
                priority="High",
                tw_start_min=420,
                tw_end_min=1080,
                service_min=15,
                status="Pending",
                is_demo=row.is_demo,
            )
        )
    row.status = "Converted"
    db.commit()
    return {"ok": True, "shipment_id": sid}


@app.post("/api/shipments/{shipment_id}/lock")
def toggle_shipment_lock(shipment_id: str, db: Session = Depends(get_db)):
    row = db.query(Shipment).filter_by(id=shipment_id).first()
    if not row:
        raise HTTPException(404, "Shipment not found.")
    row.locked = not bool(row.locked)
    db.commit()
    return {"ok": True, "id": shipment_id, "locked": row.locked}


@app.post("/api/marketplace/sos")
def find_nearby_rescue_trucks(payload: SosRequest, db: Session = Depends(get_db)):
    from urllib.parse import quote

    candidates = []
    # Check registered external truck agents
    for a in db.query(TruckAgent).all():
        d_km = round(haversine_km(payload.breakdown_lat, payload.breakdown_lon, a.lat, a.lon) * 1.25, 1)
        can_fit = a.available_kg >= payload.load_kg
        msg = (
            f"URGENT BREAKDOWN SOS (FleetMind AI): Need help moving {payload.load_kg:.0f} kg load "
            f"from {payload.location_note} ({payload.breakdown_lat:.4f},{payload.breakdown_lon:.4f}). "
            f"Google Map: https://maps.google.com/?q={payload.breakdown_lat},{payload.breakdown_lon}"
        )
        phone_digits = "".join(ch for ch in (a.phone or "") if ch.isdigit())
        if len(phone_digits) == 10:
            phone_digits = "91" + phone_digits
        candidates.append({
            "source": "Partner Agent",
            "id": a.id,
            "name": f"{a.company_name} ({a.owner_name})",
            "category": a.vehicle_category,
            "status": a.status,
            "location": a.city,
            "capacity_kg": a.available_kg,
            "can_carry_full_load": can_fit,
            "distance_km": d_km,
            "phone": a.phone,
            "whatsapp_url": f"https://wa.me/{phone_digits}?text={quote(msg)}",
        })

    # Also check internal fleet vehicles using their home depot as last-known point
    depots_map = {d.id: d for d in db.query(Depot).all()}
    for v in db.query(Vehicle).all():
        if v.id == payload.exclude_vehicle_id or not v.available:
            continue
        dep = depots_map.get(v.depot_id)
        if not dep:
            continue
        d_km = round(haversine_km(payload.breakdown_lat, payload.breakdown_lon, dep.lat, dep.lon) * 1.25, 1)
        msg = (
            f"INTERNAL SOS TRANSFER: {v.id} requested to rescue {payload.load_kg:.0f} kg from "
            f"{payload.location_note}. Map: https://maps.google.com/?q={payload.breakdown_lat},{payload.breakdown_lon}"
        )
        phone_digits = "".join(ch for ch in (v.driver_phone or "") if ch.isdigit())
        if len(phone_digits) == 10:
            phone_digits = "91" + phone_digits
        candidates.append({
            "source": "Own Fleet",
            "id": v.id,
            "name": f"{v.id} — {v.driver_name}",
            "category": v.category,
            "status": "Available (Depot)",
            "location": dep.name,
            "capacity_kg": v.weight_capacity_kg,
            "can_carry_full_load": v.weight_capacity_kg >= payload.load_kg,
            "distance_km": d_km,
            "phone": v.driver_phone,
            "whatsapp_url": f"https://wa.me/{phone_digits}?text={quote(msg)}",
        })

    candidates.sort(key=lambda c: (not c["can_carry_full_load"], c["distance_km"]))
    return {"matches": candidates[:8], "note": "Ranked by capacity fit first, then estimated road distance (km)."}


# ---------------------------------------------------------------------------
# PHASE 2 & 3 OPS: TRIP SETTLEMENTS, ROAD ALERTS & MECHANIC DIRECTORY
# ---------------------------------------------------------------------------
class SettlementIn(BaseModel):
    vehicle_id: str
    driver_name: str
    delivered_count: int = 0
    returned_count: int = 0
    cash_due_inr: float = 0.0
    cash_collected_inr: float = 0.0
    note: str = ""


class RoadAlertIn(BaseModel):
    title: str
    area: str
    severity: str = "Medium"
    reported_by: str = "Driver"


class MechanicIn(BaseModel):
    name: str
    area: str
    specialty: str = "Engine / Tyre / Breakdown"
    phone: str
    consent_shared: bool = True


@app.get("/api/ops")
def get_ops(db: Session = Depends(get_db)):
    settlements = [_to_dict(s) for s in db.query(TripSettlement).order_by(TripSettlement.created_at.desc()).all()]
    alerts = [_to_dict(a) for a in db.query(RoadAlert).order_by(RoadAlert.created_at.desc()).all()]
    mechanics = [_to_dict(m) for m in db.query(Mechanic).all()]
    for s in settlements:
        s["created_at"] = s["created_at"].isoformat() if s.get("created_at") else ""
    for a in alerts:
        a["created_at"] = a["created_at"].isoformat() if a.get("created_at") else ""
    return {"settlements": settlements, "alerts": alerts, "mechanics": mechanics}


@app.post("/api/ops/settlements")
def add_settlement(payload: SettlementIn, db: Session = Depends(get_db)):
    shortage = round(payload.cash_due_inr - payload.cash_collected_inr, 2)
    sid = f"SET-{uuid.uuid4().hex[:5].upper()}"
    db.add(TripSettlement(id=sid, shortage_inr=shortage, **payload.model_dump()))
    db.commit()
    return {"ok": True, "id": sid, "shortage_inr": shortage}


@app.post("/api/ops/alerts")
def add_alert(payload: RoadAlertIn, db: Session = Depends(get_db)):
    aid = f"ALR-{uuid.uuid4().hex[:5].upper()}"
    db.add(RoadAlert(id=aid, **payload.model_dump(), confirmations=1, approved=False))
    db.commit()
    return {"ok": True, "id": aid}


@app.post("/api/ops/alerts/{alert_id}/confirm")
def confirm_alert(alert_id: str, db: Session = Depends(get_db)):
    row = db.query(RoadAlert).filter_by(id=alert_id).first()
    if not row:
        raise HTTPException(404, "Alert not found.")
    row.confirmations += 1
    db.commit()
    return {"ok": True, "confirmations": row.confirmations}


@app.post("/api/ops/alerts/{alert_id}/approve")
def approve_alert(alert_id: str, db: Session = Depends(get_db)):
    row = db.query(RoadAlert).filter_by(id=alert_id).first()
    if not row:
        raise HTTPException(404, "Alert not found.")
    row.approved = not row.approved
    db.commit()
    return {"ok": True, "approved": row.approved}


@app.post("/api/ops/mechanics")
def add_mechanic(payload: MechanicIn, db: Session = Depends(get_db)):
    mid = f"MEC-{uuid.uuid4().hex[:5].upper()}"
    db.add(Mechanic(id=mid, **payload.model_dump(), is_demo=False))
    db.commit()
    return {"ok": True, "id": mid}
