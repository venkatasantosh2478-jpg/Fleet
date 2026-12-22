@echo off
start "FleetMind Backend" cmd /k "cd /d %~dp0backend && .\.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000"
start "FleetMind Frontend" cmd /k "cd /d %~dp0frontend && npm run dev"
echo Starting FleetMind AI... Backend: http://localhost:8000 | Frontend: http://localhost:5173
