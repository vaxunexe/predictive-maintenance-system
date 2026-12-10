"""Generate synthetic industrial motor sensor datasets for training and testing.

Note: All generated telemetry is synthetic/simulated for development,
demonstration, and testing without physical hardware.
"""

from pathlib import Path
import numpy as np
import pandas as pd

from backend.config import ML_DATA_DIR


def generate_synthetic_motor_dataset(n_samples: int = 3000, seed: int = 42) -> pd.DataFrame:
    """Create a realistic, labeled dataset of 3-phase induction motor telemetry."""
    rng = np.random.default_rng(seed)

    n_healthy = int(n_samples * 0.58)
    n_warning = int(n_samples * 0.25)
    n_critical = n_samples - n_healthy - n_warning

    # Healthy operating envelope
    healthy = pd.DataFrame(
        {
            "vibration": np.clip(rng.normal(2.2, 0.65, n_healthy), 0.4, 4.3),
            "temperature": np.clip(rng.normal(53.0, 5.5, n_healthy), 32.0, 68.0),
            "rpm": np.clip(rng.normal(1482.0, 8.0, n_healthy), 1445.0, 1515.0),
            "current": np.clip(rng.normal(11.2, 0.9, n_healthy), 8.2, 14.0),
            "condition": "Healthy",
        }
    )

    # Warning operating envelope (early bearing wear, misalignment, or thermal rise)
    warning_rpm_low = rng.normal(1405.0, 32.0, n_warning)
    warning = pd.DataFrame(
        {
            "vibration": np.clip(rng.normal(5.5, 0.75, n_warning), 4.1, 7.2),
            "temperature": np.clip(rng.normal(75.5, 4.5, n_warning), 65.0, 86.0),
            "rpm": np.clip(warning_rpm_low, 1310.0, 1565.0),
            "current": np.clip(rng.normal(15.6, 1.1, n_warning), 13.4, 18.2),
            "condition": "Warning",
        }
    )

    # Critical operating envelope (severe imbalance, overheating, overload/stall)
    critical = pd.DataFrame(
        {
            "vibration": np.clip(rng.normal(9.8, 1.8, n_critical), 6.8, 16.5),
            "temperature": np.clip(rng.normal(96.0, 8.5, n_critical), 82.0, 130.0),
            "rpm": np.clip(rng.normal(1180.0, 110.0, n_critical), 800.0, 1360.0),
            "current": np.clip(rng.normal(21.5, 2.4, n_critical), 17.2, 30.0),
            "condition": "Critical",
        }
    )

    df = pd.concat([healthy, warning, critical], ignore_index=True)
    df = df.sample(frac=1.0, random_state=seed).reset_index(drop=True)

    # Round to realistic sensor precision
    df["vibration"] = df["vibration"].round(3)
    df["temperature"] = df["temperature"].round(2)
    df["rpm"] = df["rpm"].round(1)
    df["current"] = df["current"].round(3)
    return df


def save_sample_datasets(output_dir: Path = ML_DATA_DIR) -> None:
    """Generate and save training and test CSV datasets."""
    output_dir.mkdir(parents=True, exist_ok=True)
    train_df = generate_synthetic_motor_dataset(n_samples=3000, seed=42)
    test_df = generate_synthetic_motor_dataset(n_samples=300, seed=99)

    train_path = output_dir / "sample_sensor_data.csv"
    test_path = output_dir / "sample_test_cases.csv"

    train_df.to_csv(train_path, index=False)
    test_df.to_csv(test_path, index=False)
    print(f"Saved training dataset ({len(train_df)} rows) -> {train_path}")
    print(f"Saved test dataset     ({len(test_df)} rows) -> {test_path}")


if __name__ == "__main__":
    save_sample_datasets()
