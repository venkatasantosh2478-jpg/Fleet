# FleetMind AI (`RouteSetu` Engine) — Architecture & 3-Minute Demo Script

**Team:** Tech Titans (`INF-1728`) · NSRIT  
**Problem Statement:** `PS-TRANS-03` — Multi-Depot Capacitated Vehicle Routing Optimization (MD-CVRP)  
**Event:** Infinity Hackathon 2026 · GVPIHLR, Visakhapatnam

---

## System Architecture

```mermaid
flowchart LR
    A["Inputs\n(Depots, Fleet, CSV Orders, .vrp/.yaml)"] --> B["Distance Engine\n(Cached OSRM / Haversine Fallback / Floor Euclidean)"]
    B --> C["Dual Solver\n(Nearest-Depot Baseline vs. OR-Tools GLS)"]
    C --> D["Independent Validator\n(Coverage, Weight, Vol, TW, Shift, Return Depot)"]
    D --> E["6 Deterministic Agents\n(Planning, Opt, Disruption, Cost, Risk, Exec)"]
    E --> F["Outputs\n(Command Center, Live Map, Telugu/EN WA Sheets, ZIP)"]
```

---

## 3-Minute Live Demo Script (Grand Jury)

### 0:00 – 0:30 | The Pain (Slide 2 → Command Center)
- *"Multi-depot distributors in Vizag still plan deliveries on Excel and WhatsApp. Google Maps only routes one truck from A to B — it can't balance 3 depots, 9 trucks, weight/volume limits, and time windows together."*
- Show the Command Center loaded with **3 depots (Autonagar, Madhurawada, Gajuwaka), 9 vehicles, 28 SAMPLE deliveries**.

### 0:30 – 1:15 | Live Optimization & Independent Proof (Click **Optimize Fleet**)
- Click **Optimize Fleet** (`OSRM Roads` + `Min Total Cost`).
- Point out the **Independent Constraint Validator: `PASS`** badge: *"We never show an unvalidated plan — distances and capacities are recomputed separately."*
- Read the real comparison metrics: **26/28 → 28/28 served (0 unassigned), 7 → 6 vehicles, 231.67 → 221.84 km, weight util 81.1% → 91.6%, ₹231.91 → ₹216.52 per delivery.**

### 1:15 – 1:50 | Live Vizag Map & Disruption Simulator
- Open **Live Map & Routes** → toggle **Baseline** vs. **Optimized**, click a vehicle to highlight its route & read *"Why this route?"*.
- Open **Disruption Sim** → disable `V-01` (Vehicle Breakdown) → click **Simulate & Re-Optimize** → show revised plan & cost delta without corrupting the original plan.

### 1:50 – 2:30 | Real Ops: Telugu Sheets, WhatsApp & IFAC Benchmark
- Open **Telugu Sheets & WA** → toggle **తెలుగు (Telugu)** / **English** → show 1-click **Share WhatsApp** with Google Maps pin links.
- Open **IFAC Benchmark** → click **Run Sample `.vrp` / `.yaml`** → show batch results + **Download ZIP (`sol__[instance_id].txt`)**.

### 2:30 – 3:00 | Grounded Copilot & B2B ROI
- Open **AI Copilot** → ask *"Which vehicle is most underutilized?"* or *"How much money did optimization save?"* → grounded strictly in solver JSON.
- Close with **Analytics & ROI**: `₹7,999–₹29,999/mo` SaaS for Vizag FMCG/pharma/cold-chain distributors.
