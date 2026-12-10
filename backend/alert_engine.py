"""Threshold and AI-anomaly alert evaluation with maintenance recommendations."""

from datetime import datetime, timezone
from typing import Dict, List, Tuple

from backend.config import SENSOR_THRESHOLDS
from backend.schemas import AlertItem, PredictionResult


class AlertEngine:
    """Evaluates sensor readings and ML predictions to generate actionable maintenance alerts."""

    def __init__(self, cooldown_seconds: float = 15.0) -> None:
        self.cooldown_seconds = cooldown_seconds
        self._last_alert_time: Dict[Tuple[str, str, str], datetime] = {}

    def _should_emit(self, machine_id: str, category: str, severity: str, now: datetime) -> bool:
        if self.cooldown_seconds <= 0:
            return True
        key = (machine_id, category, severity)
        prev = self._last_alert_time.get(key)
        if prev is None or (now - prev).total_seconds() >= self.cooldown_seconds:
            self._last_alert_time[key] = now
            return True
        return False

    def evaluate(
        self,
        machine_id: str,
        vibration: float,
        temperature: float,
        rpm: float,
        current: float,
        prediction: PredictionResult,
        timestamp: str,
    ) -> List[AlertItem]:
        """Evaluate all sensor limits and AI anomaly flags, returning newly triggered alerts."""
        now = datetime.now(timezone.utc)
        snapshot = {
            "vibration": round(vibration, 3),
            "temperature": round(temperature, 2),
            "rpm": round(rpm, 1),
            "current": round(current, 3),
            "condition": prediction.condition,
            "failure_risk_pct": prediction.failure_risk_pct,
        }
        alerts: List[AlertItem] = []

        def add_alert(severity: str, category: str, message: str, recommendation: str) -> None:
            if self._should_emit(machine_id, category, severity, now):
                alerts.append(
                    AlertItem(
                        machine_id=machine_id,
                        severity=severity,  # type: ignore[arg-type]
                        category=category,
                        message=message,
                        recommendation=recommendation,
                        sensor_snapshot=snapshot,
                        acknowledged=False,
                        created_at=timestamp,
                    )
                )

        # 1. Vibration check (ISO 10816-inspired)
        vib_cfg = SENSOR_THRESHOLDS["vibration"]
        if vibration >= vib_cfg["critical_high"]:
            add_alert(
                "Critical",
                "Vibration",
                f"Critical vibration detected: {vibration:.2f} mm/s (limit {vib_cfg['critical_high']} mm/s)",
                "Immediate inspection required: check shaft alignment, rotor imbalance, and bearing integrity.",
            )
        elif vibration >= vib_cfg["warning_high"]:
            add_alert(
                "Warning",
                "Vibration",
                f"Elevated vibration detected: {vibration:.2f} mm/s (limit {vib_cfg['warning_high']} mm/s)",
                "Schedule bearing lubrication check and inspect mounting bolts/couplings.",
            )

        # 2. Temperature check
        temp_cfg = SENSOR_THRESHOLDS["temperature"]
        if temperature >= temp_cfg["critical_high"]:
            add_alert(
                "Critical",
                "Temperature",
                f"Motor overheating: {temperature:.1f} °C (limit {temp_cfg['critical_high']} °C)",
                "Reduce load or halt motor; inspect cooling fan, clogged vents, and stator winding insulation.",
            )
        elif temperature >= temp_cfg["warning_high"]:
            add_alert(
                "Warning",
                "Temperature",
                f"Elevated motor temperature: {temperature:.1f} °C (limit {temp_cfg['warning_high']} °C)",
                "Verify ambient ventilation, cooling fan operation, and duty cycle.",
            )

        # 3. RPM check
        rpm_cfg = SENSOR_THRESHOLDS["rpm"]
        if rpm <= rpm_cfg["critical_low"] or rpm >= rpm_cfg["critical_high"]:
            add_alert(
                "Critical",
                "Speed (RPM)",
                f"Critical shaft speed deviation: {rpm:.0f} RPM (nominal {rpm_cfg['nominal']:.0f} RPM)",
                "Inspect for mechanical jamming, rotor drag, or VFD frequency fault immediately.",
            )
        elif rpm <= rpm_cfg["warning_low"] or rpm >= rpm_cfg["warning_high"]:
            add_alert(
                "Warning",
                "Speed (RPM)",
                f"Abnormal shaft speed: {rpm:.0f} RPM (nominal {rpm_cfg['nominal']:.0f} RPM)",
                "Check drive belt tension, coupling slip, and VFD speed reference.",
            )

        # 4. Current check
        cur_cfg = SENSOR_THRESHOLDS["current"]
        if current >= cur_cfg["critical_high"]:
            add_alert(
                "Critical",
                "Current",
                f"Critical overcurrent: {current:.2f} A (limit {cur_cfg['critical_high']} A)",
                "Check for mechanical overload, seized bearing, or phase-to-phase winding fault.",
            )
        elif current >= cur_cfg["warning_high"]:
            add_alert(
                "Warning",
                "Current",
                f"High motor current draw: {current:.2f} A (limit {cur_cfg['warning_high']} A)",
                "Inspect driven load torque and verify 3-phase voltage balance.",
            )
        elif current <= cur_cfg["warning_low"]:
            add_alert(
                "Warning",
                "Current",
                f"Low current draw: {current:.2f} A (possible underload/belt break)",
                "Verify mechanical coupling/belt integrity and load engagement.",
            )

        # 5. AI Multi-sensor Anomaly Detection (Isolation Forest)
        if prediction.is_anomaly and not alerts:
            severity = "Critical" if prediction.condition == "Critical" else "Warning"
            add_alert(
                severity,
                "AI Anomaly",
                f"Abnormal multi-sensor pattern detected (score: {prediction.anomaly_score:.3f}, risk: {prediction.failure_risk_pct:.1f}%)",
                "Isolation Forest flagged out-of-envelope behavior; perform predictive diagnostic check.",
            )

        return alerts
