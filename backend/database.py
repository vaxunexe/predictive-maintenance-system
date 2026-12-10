"""SQLite persistence layer for sensor readings, AI predictions, and alerts."""

import json
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Dict, Iterator, List, Optional

from backend.config import DB_PATH


class DatabaseManager:
    """Thread-safe SQLite manager for telemetry, predictions, and alert history."""

    def __init__(self, db_path: Path = DB_PATH) -> None:
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self.init_db()

    @contextmanager
    def _connect(self) -> Iterator[sqlite3.Connection]:
        conn = sqlite3.connect(str(self.db_path), check_same_thread=False, timeout=15.0)
        conn.row_factory = sqlite3.Row
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def init_db(self) -> None:
        """Create required tables and indexes if they do not exist."""
        with self._connect() as conn:
            conn.executescript(
                """
                PRAGMA journal_mode=WAL;

                CREATE TABLE IF NOT EXISTS sensor_readings (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    machine_id TEXT NOT NULL,
                    vibration REAL NOT NULL,
                    temperature REAL NOT NULL,
                    rpm REAL NOT NULL,
                    current REAL NOT NULL,
                    source TEXT NOT NULL,
                    condition TEXT NOT NULL,
                    failure_risk_pct REAL NOT NULL,
                    confidence_pct REAL NOT NULL,
                    is_anomaly INTEGER NOT NULL,
                    anomaly_score REAL NOT NULL,
                    class_probabilities TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_readings_created_at
                    ON sensor_readings (created_at DESC);
                CREATE INDEX IF NOT EXISTS idx_readings_machine
                    ON sensor_readings (machine_id, created_at DESC);

                CREATE TABLE IF NOT EXISTS alerts (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    machine_id TEXT NOT NULL,
                    severity TEXT NOT NULL,
                    category TEXT NOT NULL,
                    message TEXT NOT NULL,
                    recommendation TEXT NOT NULL,
                    sensor_snapshot TEXT NOT NULL,
                    acknowledged INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_alerts_created_at
                    ON alerts (created_at DESC);
                """
            )

    def insert_reading(
        self,
        machine_id: str,
        vibration: float,
        temperature: float,
        rpm: float,
        current: float,
        source: str,
        condition: str,
        failure_risk_pct: float,
        confidence_pct: float,
        is_anomaly: bool,
        anomaly_score: float,
        class_probabilities: Dict[str, float],
        created_at: str,
    ) -> int:
        """Persist a sensor reading and its ML prediction, returning the row ID."""
        with self._connect() as conn:
            cursor = conn.execute(
                """
                INSERT INTO sensor_readings (
                    machine_id, vibration, temperature, rpm, current, source,
                    condition, failure_risk_pct, confidence_pct, is_anomaly,
                    anomaly_score, class_probabilities, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    machine_id,
                    round(vibration, 4),
                    round(temperature, 4),
                    round(rpm, 2),
                    round(current, 4),
                    source,
                    condition,
                    round(failure_risk_pct, 2),
                    round(confidence_pct, 2),
                    1 if is_anomaly else 0,
                    round(anomaly_score, 4),
                    json.dumps(class_probabilities),
                    created_at,
                ),
            )
            return int(cursor.lastrowid)

    def insert_alert(
        self,
        machine_id: str,
        severity: str,
        category: str,
        message: str,
        recommendation: str,
        sensor_snapshot: Dict[str, Any],
        created_at: str,
    ) -> int:
        """Persist a new maintenance alert and return its ID."""
        with self._connect() as conn:
            cursor = conn.execute(
                """
                INSERT INTO alerts (
                    machine_id, severity, category, message,
                    recommendation, sensor_snapshot, acknowledged, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, 0, ?)
                """,
                (
                    machine_id,
                    severity,
                    category,
                    message,
                    recommendation,
                    json.dumps(sensor_snapshot),
                    created_at,
                ),
            )
            return int(cursor.lastrowid)

    def get_recent_readings(
        self,
        limit: int = 100,
        machine_id: Optional[str] = None,
        condition: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        """Fetch recent readings ordered oldest-to-newest for charting or newest-first."""
        query = "SELECT * FROM sensor_readings WHERE 1=1"
        params: List[Any] = []
        if machine_id:
            query += " AND machine_id = ?"
            params.append(machine_id)
        if condition:
            query += " AND condition = ?"
            params.append(condition)
        query += " ORDER BY id DESC LIMIT ?"
        params.append(limit)

        with self._connect() as conn:
            rows = conn.execute(query, params).fetchall()

        results: List[Dict[str, Any]] = []
        for row in rows:
            item = dict(row)
            item["is_anomaly"] = bool(item["is_anomaly"])
            item["class_probabilities"] = json.loads(item["class_probabilities"])
            results.append(item)
        return results

    def get_all_readings_for_export(self, machine_id: Optional[str] = None, limit: int = 5000) -> List[Dict[str, Any]]:
        """Return historical readings for CSV export."""
        return self.get_recent_readings(limit=limit, machine_id=machine_id)

    def get_alerts(self, limit: int = 50, unacknowledged_only: bool = False) -> List[Dict[str, Any]]:
        """Fetch recent alerts."""
        query = "SELECT * FROM alerts"
        params: List[Any] = []
        if unacknowledged_only:
            query += " WHERE acknowledged = 0"
        query += " ORDER BY id DESC LIMIT ?"
        params.append(limit)

        with self._connect() as conn:
            rows = conn.execute(query, params).fetchall()

        results: List[Dict[str, Any]] = []
        for row in rows:
            item = dict(row)
            item["acknowledged"] = bool(item["acknowledged"])
            item["sensor_snapshot"] = json.loads(item["sensor_snapshot"])
            results.append(item)
        return results

    def acknowledge_alert(self, alert_id: int) -> bool:
        """Mark an alert as acknowledged. Returns True if a row was updated."""
        with self._connect() as conn:
            cursor = conn.execute("UPDATE alerts SET acknowledged = 1 WHERE id = ?", (alert_id,))
            return cursor.rowcount > 0

    def get_summary_stats(self, machine_id: Optional[str] = None) -> Dict[str, Any]:
        """Compute aggregate historical performance statistics."""
        where_clause = " WHERE machine_id = ?" if machine_id else ""
        params: List[Any] = [machine_id] if machine_id else []

        with self._connect() as conn:
            agg = conn.execute(
                f"""
                SELECT
                    COUNT(*) AS total_readings,
                    AVG(vibration) AS avg_vibration,
                    MAX(vibration) AS max_vibration,
                    AVG(temperature) AS avg_temperature,
                    MAX(temperature) AS max_temperature,
                    AVG(rpm) AS avg_rpm,
                    AVG(current) AS avg_current,
                    MAX(current) AS max_current,
                    AVG(failure_risk_pct) AS avg_failure_risk,
                    SUM(CASE WHEN condition = 'Healthy' THEN 1 ELSE 0 END) AS healthy_count,
                    SUM(CASE WHEN condition = 'Warning' THEN 1 ELSE 0 END) AS warning_count,
                    SUM(CASE WHEN condition = 'Critical' THEN 1 ELSE 0 END) AS critical_count,
                    SUM(CASE WHEN is_anomaly = 1 THEN 1 ELSE 0 END) AS anomaly_count
                FROM sensor_readings
                {where_clause}
                """,
                params,
            ).fetchone()

            active_alerts = conn.execute(
                "SELECT COUNT(*) AS cnt FROM alerts WHERE acknowledged = 0"
            ).fetchone()["cnt"]

        return {
            "total_readings": agg["total_readings"] or 0,
            "avg_vibration": round(agg["avg_vibration"] or 0.0, 2),
            "max_vibration": round(agg["max_vibration"] or 0.0, 2),
            "avg_temperature": round(agg["avg_temperature"] or 0.0, 2),
            "max_temperature": round(agg["max_temperature"] or 0.0, 2),
            "avg_rpm": round(agg["avg_rpm"] or 0.0, 1),
            "avg_current": round(agg["avg_current"] or 0.0, 2),
            "max_current": round(agg["max_current"] or 0.0, 2),
            "avg_failure_risk": round(agg["avg_failure_risk"] or 0.0, 2),
            "healthy_count": agg["healthy_count"] or 0,
            "warning_count": agg["warning_count"] or 0,
            "critical_count": agg["critical_count"] or 0,
            "anomaly_count": agg["anomaly_count"] or 0,
            "active_alerts": active_alerts or 0,
        }

    def clear_history(self) -> None:
        """Clear all telemetry and alert records (useful for resetting demo/tests)."""
        with self._connect() as conn:
            conn.execute("DELETE FROM sensor_readings")
            conn.execute("DELETE FROM alerts")
