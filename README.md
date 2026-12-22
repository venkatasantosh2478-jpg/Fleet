# FleetMind AI (`RouteSetu` Engine) — PS-TRANS-03

**Multi-Depot Capacitated Vehicle Routing Optimization (MD-CVRP)**  
Built 100% fresh for **Infinity Hackathon 2026** (GVPIHLR, Visakhapatnam) • Team **Tech Titans · INF-1728 · NSRIT**

---

## Key Features
- **True Multi-Depot OR-Tools Solver:** Jointly selects depot, vehicle, and delivery sequence under weight (`kg`), volume (`m³`), time windows, fixed + variable costs (`₹/km`), and Guided Local Search.
- **Independent Constraint Validator:** Recomputes distances, loads, endpoints, coverage, and time windows before displaying any plan (`PASS/FAIL`).
- **Dual Modes:**
  1. **Vizag Distributor Command Center:** 3 SAMPLE depots (Autonagar, Madhurawada, Gajuwaka), 9 heterogeneous vehicles, 28 deliveries, cached **OSRM** road matrix (with clearly labelled Haversine fallback), interactive **Leaflet** map, and Before vs. After savings.
  2. **IFAC MIM 2025 Benchmark Runner:** Parses `.vrp` & `.yaml` instances with floor-rounded 2D Euclidean distance, batch solves, and exports `sol__[instance_id].txt` zipped.
- **Disruption Simulator:** Live What-If re-optimization for Vehicle Breakdown, Depot Closure, Demand Surge (`+%`), and Urgent Critical Orders.
- **Telugu & English Driver Sheets:** 1-click **WhatsApp share links** containing Google Maps pins for every stop.
- **6 Deterministic AI Agents + Grounded Copilot:** Zero paid LLM APIs required; answers strictly from SQLite & latest solver outputs.

---

## Quick Start (One Command / Two Terminals)

### Backend (FastAPI + OR-Tools + SQLite)
```powershell
cd backend
.\.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000
```

### Frontend (React + TypeScript + Vite)
```powershell
cd frontend
npm run dev
```

### Run Automated Tests
```powershell
cd backend
.\.venv\Scripts\python -m pytest -v
```
