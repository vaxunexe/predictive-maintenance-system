"""Real-time AI inference engine using Random Forest and Isolation Forest."""

import json
from pathlib import Path
from typing import Any, Dict, Optional

import joblib
import numpy as np

from backend.config import CONDITION_LABELS, ML_ARTIFACTS_DIR
from backend.schemas import PredictionResult
from ml.train_model import train_and_evaluate


class PredictiveMaintenanceEngine:
    """Loads trained Scikit-learn artifacts and performs real-time health & anomaly inference."""

    def __init__(self, artifacts_dir: Path = ML_ARTIFACTS_DIR) -> None:
        self.artifacts_dir = Path(artifacts_dir)
        self.scaler = None
        self.rf_model = None
        self.iso_model = None
        self.metrics: Dict[str, Any] = {}
        self.load_or_train()

    def load_or_train(self) -> None:
        """Load saved model artifacts, or train them automatically if missing."""
        scaler_path = self.artifacts_dir / "scaler.joblib"
        rf_path = self.artifacts_dir / "rf_classifier.joblib"
        iso_path = self.artifacts_dir / "isolation_forest.joblib"
        metrics_path = self.artifacts_dir / "model_metrics.json"

        if not (scaler_path.exists() and rf_path.exists() and iso_path.exists()):
            train_and_evaluate(artifacts_dir=self.artifacts_dir)

        self.scaler = joblib.load(scaler_path)
        self.rf_model = joblib.load(rf_path)
        self.iso_model = joblib.load(iso_path)

        if metrics_path.exists():
            with open(metrics_path, "r", encoding="utf-8") as f:
                self.metrics = json.load(f)

    def predict(
        self,
        vibration: float,
        temperature: float,
        rpm: float,
        current: float,
    ) -> PredictionResult:
        """Run classification, anomaly detection, failure risk estimation, and confidence scoring."""
        if self.scaler is None or self.rf_model is None or self.iso_model is None:
            raise RuntimeError("ML models are not loaded.")

        features = np.array([[vibration, temperature, rpm, current]], dtype=float)
        scaled = self.scaler.transform(features)

        # Random Forest probabilities
        probs = self.rf_model.predict_proba(scaled)[0]
        classes = list(self.rf_model.classes_)
        prob_map: Dict[str, float] = {label: 0.0 for label in CONDITION_LABELS}
        for cls_name, prob in zip(classes, probs):
            prob_map[str(cls_name)] = round(float(prob) * 100.0, 2)

        predicted_condition = str(classes[int(np.argmax(probs))])
        confidence_pct = round(float(np.max(probs)) * 100.0, 2)

        # Isolation Forest anomaly detection (1 = normal, -1 = anomaly)
        iso_label = int(self.iso_model.predict(scaled)[0])
        is_anomaly = iso_label == -1
        # decision_function: positive = inlier, negative = outlier
        anomaly_score = round(float(self.iso_model.decision_function(scaled)[0]), 4)

        # Weighted failure risk (0-100%)
        p_warn = prob_map.get("Warning", 0.0) / 100.0
        p_crit = prob_map.get("Critical", 0.0) / 100.0
        base_risk = (p_warn * 50.0) + (p_crit * 100.0)
        if is_anomaly and predicted_condition == "Healthy":
            base_risk = max(base_risk, 28.0)
        elif is_anomaly:
            base_risk = min(99.9, base_risk + 8.0)

        failure_risk_pct = round(float(np.clip(base_risk, 0.0, 100.0)), 2)

        return PredictionResult(
            condition=predicted_condition,  # type: ignore[arg-type]
            failure_risk_pct=failure_risk_pct,
            confidence_pct=confidence_pct,
            is_anomaly=is_anomaly,
            anomaly_score=anomaly_score,
            class_probabilities=prob_map,
        )

    def get_metrics(self) -> Dict[str, Any]:
        """Return model evaluation metrics."""
        return self.metrics
