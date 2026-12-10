"""Train and evaluate Random Forest & Isolation Forest models for predictive maintenance."""

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest, RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler

from backend.config import CONDITION_LABELS, FEATURE_COLUMNS, ML_ARTIFACTS_DIR, ML_DATA_DIR
from ml.generate_dataset import save_sample_datasets


def train_and_evaluate(
    data_path: Path = ML_DATA_DIR / "sample_sensor_data.csv",
    artifacts_dir: Path = ML_ARTIFACTS_DIR,
) -> Dict[str, Any]:
    """Train scaler, Random Forest classifier, and Isolation Forest anomaly detector."""
    if not data_path.exists():
        save_sample_datasets(data_path.parent)

    df = pd.read_csv(data_path)
    X = df[FEATURE_COLUMNS].values
    y = df["condition"].values

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, random_state=42, stratify=y
    )

    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    X_test_scaled = scaler.transform(X_test)

    # 1. Supervised multi-class classifier (Healthy / Warning / Critical)
    rf_model = RandomForestClassifier(
        n_estimators=150,
        max_depth=12,
        min_samples_split=4,
        class_weight="balanced",
        random_state=42,
        n_jobs=-1,
    )
    rf_model.fit(X_train_scaled, y_train)
    y_pred = rf_model.predict(X_test_scaled)

    rf_metrics = {
        "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
        "precision_weighted": round(float(precision_score(y_test, y_pred, average="weighted")), 4),
        "recall_weighted": round(float(recall_score(y_test, y_pred, average="weighted")), 4),
        "f1_weighted": round(float(f1_score(y_test, y_pred, average="weighted")), 4),
        "confusion_matrix": confusion_matrix(y_test, y_pred, labels=CONDITION_LABELS).tolist(),
        "labels": CONDITION_LABELS,
        "classification_report": classification_report(
            y_test, y_pred, labels=CONDITION_LABELS, output_dict=True
        ),
        "feature_importances": {
            col: round(float(imp), 4)
            for col, imp in zip(FEATURE_COLUMNS, rf_model.feature_importances_)
        },
    }

    # 2. Unsupervised anomaly detector trained on Healthy baseline samples
    healthy_mask = y_train == "Healthy"
    iso_model = IsolationForest(
        n_estimators=150,
        contamination=0.04,
        random_state=42,
        n_jobs=-1,
    )
    iso_model.fit(X_train_scaled[healthy_mask])

    iso_pred = iso_model.predict(X_test_scaled)  # 1 = normal, -1 = anomaly
    y_test_binary = np.where(y_test == "Healthy", 1, -1)
    iso_metrics = {
        "anomaly_accuracy": round(float(accuracy_score(y_test_binary, iso_pred)), 4),
        "anomaly_precision": round(
            float(precision_score(y_test_binary, iso_pred, pos_label=-1)), 4
        ),
        "anomaly_recall": round(
            float(recall_score(y_test_binary, iso_pred, pos_label=-1)), 4
        ),
        "anomaly_f1": round(float(f1_score(y_test_binary, iso_pred, pos_label=-1)), 4),
    }

    artifacts_dir.mkdir(parents=True, exist_ok=True)
    joblib.dump(scaler, artifacts_dir / "scaler.joblib")
    joblib.dump(rf_model, artifacts_dir / "rf_classifier.joblib")
    joblib.dump(iso_model, artifacts_dir / "isolation_forest.joblib")

    metrics_payload: Dict[str, Any] = {
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "dataset_rows": int(len(df)),
        "train_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
        "features": FEATURE_COLUMNS,
        "note": "Trained on synthetic/simulated industrial motor telemetry for demonstration.",
        "random_forest": rf_metrics,
        "isolation_forest": iso_metrics,
    }

    with open(artifacts_dir / "model_metrics.json", "w", encoding="utf-8") as f:
        json.dump(metrics_payload, f, indent=2)

    print(f"Random Forest Accuracy: {rf_metrics['accuracy']:.4f}, F1: {rf_metrics['f1_weighted']:.4f}")
    print(
        f"Isolation Forest Anomaly F1: {iso_metrics['anomaly_f1']:.4f} "
        f"(Precision: {iso_metrics['anomaly_precision']:.4f}, Recall: {iso_metrics['anomaly_recall']:.4f})"
    )
    print(f"Saved ML artifacts to {artifacts_dir}")
    return metrics_payload


if __name__ == "__main__":
    train_and_evaluate()
