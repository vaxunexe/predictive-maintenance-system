"""Centralized configuration, file paths, and industrial sensor thresholds."""

import os
from pathlib import Path
from typing import Dict, List

BASE_DIR: Path = Path(__file__).resolve().parent.parent
# Vercel serverless functions have a read-only filesystem except /tmp
if os.environ.get("VERCEL"):
    DATA_DIR: Path = Path("/tmp/predictive_maintenance_data")
else:
    DATA_DIR: Path = BASE_DIR / "data"
DB_PATH: Path = DATA_DIR / "predictive_maintenance.db"
ML_DIR: Path = BASE_DIR / "ml"
ML_DATA_DIR: Path = ML_DIR / "data"
ML_ARTIFACTS_DIR: Path = ML_DIR / "artifacts"
FRONTEND_DIR: Path = Path(__file__).resolve().parent / "static"

FEATURE_COLUMNS: List[str] = ["vibration", "temperature", "rpm", "current"]
CONDITION_LABELS: List[str] = ["Healthy", "Warning", "Critical"]

# Industrial 3-Phase Induction Motor Thresholds (ISO 10816-inspired vibration + thermal/electrical limits)
SENSOR_THRESHOLDS: Dict[str, Dict[str, float]] = {
    "vibration": {
        "unit": "mm/s",
        "min_valid": 0.0,
        "max_valid": 50.0,
        "warning_high": 4.5,
        "critical_high": 7.1,
    },
    "temperature": {
        "unit": "°C",
        "min_valid": -20.0,
        "max_valid": 200.0,
        "warning_high": 70.0,
        "critical_high": 85.0,
    },
    "rpm": {
        "unit": "RPM",
        "min_valid": 0.0,
        "max_valid": 5000.0,
        "nominal": 1480.0,
        "warning_low": 1350.0,
        "warning_high": 1580.0,
        "critical_low": 1200.0,
        "critical_high": 1650.0,
    },
    "current": {
        "unit": "A",
        "min_valid": 0.0,
        "max_valid": 100.0,
        "warning_low": 5.0,
        "warning_high": 14.5,
        "critical_high": 18.0,
    },
}

DEFAULT_MACHINE_ID: str = "MOTOR-IND-01"
SIMULATION_INTERVAL_SECONDS: float = 2.0
