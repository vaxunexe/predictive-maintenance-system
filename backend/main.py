"""FastAPI backend for the AI-Powered Predictive Maintenance & Machine Health Monitoring System."""

import asyncio
import csv
import io
import logging
import os
import sys
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

# Ensure project root is on sys.path for serverless runtimes (e.g., Vercel)
_ROOT_DIR = str(Path(__file__).resolve().parent.parent)
if _ROOT_DIR not in sys.path:
    sys.path.insert(0, _ROOT_DIR)

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles

from backend.alert_engine import AlertEngine
from backend.config import (
    DEFAULT_MACHINE_ID,
    FRONTEND_DIR,
    SENSOR_THRESHOLDS,
    SIMULATION_INTERVAL_SECONDS,
)
from backend.database import DatabaseManager
from backend.ml_engine import PredictiveMaintenanceEngine
from backend.schemas import (
    AlertItem,
    ModeSwitchRequest,
    SensorReadingInput,
    SimulationConfigRequest,
    TelemetryRecordResponse,
)
from backend.simulator import MotorSensorSimulator

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("predictive_maintenance")


class AppState:
    """Holds shared application services and runtime mode state."""

    def __init__(
        self,
        db: Optional[DatabaseManager] = None,
        ml_engine: Optional[PredictiveMaintenanceEngine] = None,
        alert_engine: Optional[AlertEngine] = None,
    ) -> None:
        self.db = db or DatabaseManager()
        self.ml_engine = ml_engine or PredictiveMaintenanceEngine()
        self.alert_engine = alert_engine or AlertEngine(cooldown_seconds=15.0)
        self.simulator = MotorSensorSimulator(profile="healthy")
        self.mode: str = "SIMULATION"  # "SIMULATION" or "ESP32"
        self.sim_enabled: bool = True
        self.sim_interval: float = SIMULATION_INTERVAL_SECONDS
        self._sim_task: Optional[asyncio.Task] = None


_state: Optional[AppState] = None


def get_state() -> AppState:
    """Lazily initialize AppState so module import never fails in serverless runtimes."""
    global _state
    if _state is None:
        _state = AppState()
    return _state


class _LazyStateProxy:
    def __getattr__(self, name: str) -> Any:
        return getattr(get_state(), name)

    def __setattr__(self, name: str, value: Any) -> None:
        setattr(get_state(), name, value)


state: Any = _LazyStateProxy()


def process_reading(payload: SensorReadingInput) -> TelemetryRecordResponse:
    """Run ML inference, evaluate alerts, and persist reading + alerts to SQLite."""
    ts = payload.timestamp or datetime.now(timezone.utc).isoformat()
    prediction = state.ml_engine.predict(
        vibration=payload.vibration,
        temperature=payload.temperature,
        rpm=payload.rpm,
        current=payload.current,
    )

    reading_id = state.db.insert_reading(
        machine_id=payload.machine_id,
        vibration=payload.vibration,
        temperature=payload.temperature,
        rpm=payload.rpm,
        current=payload.current,
        source=payload.source,
        condition=prediction.condition,
        failure_risk_pct=prediction.failure_risk_pct,
        confidence_pct=prediction.confidence_pct,
        is_anomaly=prediction.is_anomaly,
        anomaly_score=prediction.anomaly_score,
        class_probabilities=prediction.class_probabilities,
        created_at=ts,
    )

    triggered_alerts = state.alert_engine.evaluate(
        machine_id=payload.machine_id,
        vibration=payload.vibration,
        temperature=payload.temperature,
        rpm=payload.rpm,
        current=payload.current,
        prediction=prediction,
        timestamp=ts,
    )

    persisted_alerts: List[AlertItem] = []
    for alert in triggered_alerts:
        alert_id = state.db.insert_alert(
            machine_id=alert.machine_id,
            severity=alert.severity,
            category=alert.category,
            message=alert.message,
            recommendation=alert.recommendation,
            sensor_snapshot=alert.sensor_snapshot,
            created_at=alert.created_at,
        )
        alert.id = alert_id
        persisted_alerts.append(alert)

    return TelemetryRecordResponse(
        id=reading_id,
        machine_id=payload.machine_id,
        vibration=payload.vibration,
        temperature=payload.temperature,
        rpm=payload.rpm,
        current=payload.current,
        source=payload.source,
        timestamp=ts,
        prediction=prediction,
        alerts_triggered=persisted_alerts,
    )


async def _simulation_loop() -> None:
    """Background loop generating simulated sensor readings when in SIMULATION mode."""
    while True:
        try:
            if state.mode == "SIMULATION" and state.sim_enabled:
                sample = state.simulator.next_reading()
                payload = SensorReadingInput(
                    machine_id=DEFAULT_MACHINE_ID,
                    vibration=sample["vibration"],
                    temperature=sample["temperature"],
                    rpm=sample["rpm"],
                    current=sample["current"],
                    source="SIMULATION",
                )
                process_reading(payload)
        except asyncio.CancelledError:
            break
        except Exception as exc:
            logger.exception("Simulation loop error: %s", exc)
        await asyncio.sleep(state.sim_interval)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialize DB/ML models and start the background simulation loop."""
    if state.db.get_summary_stats()["total_readings"] == 0:
        logger.info("Seeding initial simulated telemetry samples...")
        for _ in range(12):
            sample = state.simulator.next_reading()
            process_reading(
                SensorReadingInput(
                    machine_id=DEFAULT_MACHINE_ID,
                    vibration=sample["vibration"],
                    temperature=sample["temperature"],
                    rpm=sample["rpm"],
                    current=sample["current"],
                    source="SIMULATION",
                )
            )
    if not os.environ.get("VERCEL"):
        state._sim_task = asyncio.create_task(_simulation_loop())
    logger.info("Predictive Maintenance Backend started in %s mode.", state.mode)
    try:
        yield
    finally:
        if state._sim_task:
            state._sim_task.cancel()
            try:
                await state._sim_task
            except asyncio.CancelledError:
                pass


app = FastAPI(
    title="AI-Powered Predictive Maintenance & Machine Health Monitoring System",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def global_exception_handler(request, exc: Exception):
    logger.exception("Unhandled server error: %s", exc)
    return JSONResponse(status_code=500, content={"detail": "Internal server error", "error": str(exc)})


@app.get("/api/health")
def health_check() -> Dict[str, Any]:
    return {
        "status": "ok",
        "mode": state.mode,
        "simulation_enabled": state.sim_enabled,
        "simulation_profile": state.simulator.profile,
        "models_loaded": state.ml_engine.rf_model is not None,
    }


@app.post("/api/sensors/ingest", response_model=TelemetryRecordResponse, status_code=201)
def ingest_sensor_reading(payload: SensorReadingInput) -> TelemetryRecordResponse:
    """Ingest a live reading from ESP32 hardware or an external test client."""
    return process_reading(payload)


@app.get("/api/dashboard/live")
def get_live_dashboard(limit: int = Query(default=40, ge=5, le=200)) -> Dict[str, Any]:
    """Return latest telemetry, chart series, alerts, and summary stats."""
    # On serverless (Vercel), generate a fresh simulated sample on each poll
    if os.environ.get("VERCEL") and state.mode == "SIMULATION" and state.sim_enabled:
        sample = state.simulator.next_reading()
        process_reading(
            SensorReadingInput(
                machine_id=DEFAULT_MACHINE_ID,
                vibration=sample["vibration"],
                temperature=sample["temperature"],
                rpm=sample["rpm"],
                current=sample["current"],
                source="SIMULATION",
            )
        )
    recent_desc = state.db.get_recent_readings(limit=limit)
    latest = recent_desc[0] if recent_desc else None
    chart_series = list(reversed(recent_desc))
    alerts = state.db.get_alerts(limit=25)
    stats = state.db.get_summary_stats()

    return {
        "mode": state.mode,
        "simulation": {
            "enabled": state.sim_enabled,
            "profile": state.simulator.profile,
            "interval_seconds": state.sim_interval,
        },
        "latest": latest,
        "series": chart_series,
        "alerts": alerts,
        "stats": stats,
        "thresholds": SENSOR_THRESHOLDS,
    }


@app.get("/api/history")
def get_history(
    limit: int = Query(default=100, ge=1, le=2000),
    condition: Optional[str] = Query(default=None),
    machine_id: Optional[str] = Query(default=None),
) -> Dict[str, Any]:
    """Fetch historical readings and summary statistics."""
    readings = state.db.get_recent_readings(limit=limit, machine_id=machine_id, condition=condition)
    stats = state.db.get_summary_stats(machine_id=machine_id)
    return {"readings": readings, "stats": stats}


@app.get("/api/alerts")
def get_alerts(
    limit: int = Query(default=50, ge=1, le=500),
    unacknowledged_only: bool = Query(default=False),
) -> Dict[str, Any]:
    return {"alerts": state.db.get_alerts(limit=limit, unacknowledged_only=unacknowledged_only)}


@app.post("/api/alerts/{alert_id}/acknowledge")
def acknowledge_alert(alert_id: int) -> Dict[str, Any]:
    updated = state.db.acknowledge_alert(alert_id)
    if not updated:
        raise HTTPException(status_code=404, detail=f"Alert {alert_id} not found")
    return {"acknowledged": True, "alert_id": alert_id}


@app.get("/api/export/csv")
def export_csv(machine_id: Optional[str] = Query(default=None)) -> StreamingResponse:
    """Export stored sensor readings and AI predictions as a downloadable CSV report."""
    rows = state.db.get_all_readings_for_export(machine_id=machine_id)
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "id",
            "created_at",
            "machine_id",
            "source",
            "vibration_mm_s",
            "temperature_c",
            "rpm",
            "current_a",
            "predicted_condition",
            "failure_risk_pct",
            "confidence_pct",
            "is_anomaly",
            "anomaly_score",
        ]
    )
    for r in rows:
        writer.writerow(
            [
                r["id"],
                r["created_at"],
                r["machine_id"],
                r["source"],
                r["vibration"],
                r["temperature"],
                r["rpm"],
                r["current"],
                r["condition"],
                r["failure_risk_pct"],
                r["confidence_pct"],
                r["is_anomaly"],
                r["anomaly_score"],
            ]
        )
    output.seek(0)
    filename = f"predictive_maintenance_report_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}.csv"
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.get("/api/model/metrics")
def get_model_metrics() -> Dict[str, Any]:
    return state.ml_engine.get_metrics()


@app.post("/api/simulation/config")
def configure_simulation(cfg: SimulationConfigRequest) -> Dict[str, Any]:
    if cfg.enabled is not None:
        state.sim_enabled = cfg.enabled
    if cfg.profile is not None:
        state.simulator.set_profile(cfg.profile)
    if cfg.interval_seconds is not None:
        state.sim_interval = cfg.interval_seconds
    return {
        "mode": state.mode,
        "enabled": state.sim_enabled,
        "profile": state.simulator.profile,
        "interval_seconds": state.sim_interval,
    }


@app.post("/api/mode")
def switch_mode(req: ModeSwitchRequest) -> Dict[str, Any]:
    state.mode = req.mode
    if req.mode == "ESP32":
        state.sim_enabled = False
    return {"mode": state.mode, "simulation_enabled": state.sim_enabled}


@app.post("/api/history/clear")
def clear_history() -> Dict[str, Any]:
    state.db.clear_history()
    return {"cleared": True}


# Serve frontend static files - mount assets and root files
if FRONTEND_DIR.exists():
    # Mount /assets/ for JS/CSS bundles (index.html references /assets/...)
    assets_dir = FRONTEND_DIR / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    # Serve favicon.svg, icons.svg from root
    @app.get("/favicon.svg")
    def serve_favicon():
        favicon_path = FRONTEND_DIR / "favicon.svg"
        if favicon_path.exists():
            return FileResponse(str(favicon_path))
        raise HTTPException(status_code=404, detail="Favicon not found")

    @app.get("/icons.svg")
    def serve_icons():
        icons_path = FRONTEND_DIR / "icons.svg"
        if icons_path.exists():
            return FileResponse(str(icons_path))
        raise HTTPException(status_code=404, detail="Icons not found")


@app.get("/")
def serve_dashboard() -> FileResponse:
    index_path = FRONTEND_DIR / "index.html"
    if not index_path.exists():
        raise HTTPException(status_code=404, detail="Dashboard frontend not found")
    return FileResponse(str(index_path))
