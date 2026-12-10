"""Unit tests for dataset generation, ML model training, and real-time inference."""

from pathlib import Path
from backend.ml_engine import PredictiveMaintenanceEngine
from ml.generate_dataset import generate_synthetic_motor_dataset
from ml.train_model import train_and_evaluate


def test_dataset_generation() -> None:
    df = generate_synthetic_motor_dataset(n_samples=300, seed=7)
    assert len(df) == 300
    assert set(df.columns) == {"vibration", "temperature", "rpm", "current", "condition"}
    assert set(df["condition"].unique()) == {"Healthy", "Warning", "Critical"}


def test_training_and_inference(tmp_path: Path) -> None:
    data_csv = tmp_path / "train.csv"
    df = generate_synthetic_motor_dataset(n_samples=600, seed=11)
    df.to_csv(data_csv, index=False)

    artifacts_dir = tmp_path / "artifacts"
    metrics = train_and_evaluate(data_path=data_csv, artifacts_dir=artifacts_dir)
    assert metrics["random_forest"]["accuracy"] >= 0.90

    engine = PredictiveMaintenanceEngine(artifacts_dir=artifacts_dir)

    healthy = engine.predict(vibration=2.1, temperature=52.0, rpm=1482.0, current=11.0)
    assert healthy.condition == "Healthy"
    assert healthy.failure_risk_pct < 35.0

    critical = engine.predict(vibration=10.5, temperature=98.0, rpm=1120.0, current=22.5)
    assert critical.condition == "Critical"
    assert critical.failure_risk_pct >= 70.0
    assert critical.is_anomaly is True
