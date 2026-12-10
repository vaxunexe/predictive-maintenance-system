"""Physics-inspired industrial motor telemetry simulator for hardware-free operation."""

import math
import random
from typing import Dict, Literal

SimulationProfile = Literal["healthy", "degrading", "critical", "intermittent"]


class MotorSensorSimulator:
    """Generates continuous, realistic 3-phase motor sensor readings without physical hardware."""

    def __init__(self, profile: SimulationProfile = "healthy", seed: int = 42) -> None:
        self.profile: SimulationProfile = profile
        self._rng = random.Random(seed)
        self._step: int = 0

    def set_profile(self, profile: SimulationProfile) -> None:
        """Switch simulation operating profile."""
        self.profile = profile

    def next_reading(self) -> Dict[str, float]:
        """Generate the next telemetry sample based on the active operating profile."""
        self._step += 1
        wave = math.sin(self._step * 0.25)

        if self.profile == "healthy":
            vibration = 2.1 + 0.35 * wave + self._rng.gauss(0, 0.25)
            temperature = 52.0 + 1.8 * wave + self._rng.gauss(0, 0.8)
            rpm = 1482.0 + 4.0 * wave + self._rng.gauss(0, 3.5)
            current = 11.2 + 0.4 * wave + self._rng.gauss(0, 0.3)

        elif self.profile == "degrading":
            # Progressive bearing wear & thermal drift
            drift = min(1.0, (self._step % 40) / 40.0)
            vibration = 4.2 + 2.3 * drift + self._rng.gauss(0, 0.35)
            temperature = 68.0 + 12.0 * drift + self._rng.gauss(0, 1.0)
            rpm = 1445.0 - 55.0 * drift + self._rng.gauss(0, 6.0)
            current = 14.0 + 3.0 * drift + self._rng.gauss(0, 0.45)

        elif self.profile == "critical":
            vibration = 9.4 + 1.5 * wave + self._rng.gauss(0, 0.8)
            temperature = 94.0 + 4.0 * wave + self._rng.gauss(0, 1.5)
            rpm = 1190.0 + 35.0 * wave + self._rng.gauss(0, 22.0)
            current = 21.0 + 1.8 * wave + self._rng.gauss(0, 0.7)

        else:  # intermittent
            phase = self._step % 20
            if phase < 12:
                vibration = 2.3 + self._rng.gauss(0, 0.3)
                temperature = 55.0 + self._rng.gauss(0, 1.0)
                rpm = 1480.0 + self._rng.gauss(0, 4.0)
                current = 11.4 + self._rng.gauss(0, 0.35)
            elif phase < 17:
                vibration = 5.6 + self._rng.gauss(0, 0.45)
                temperature = 75.0 + self._rng.gauss(0, 1.2)
                rpm = 1395.0 + self._rng.gauss(0, 10.0)
                current = 15.8 + self._rng.gauss(0, 0.5)
            else:
                vibration = 8.9 + self._rng.gauss(0, 0.6)
                temperature = 90.0 + self._rng.gauss(0, 1.8)
                rpm = 1230.0 + self._rng.gauss(0, 18.0)
                current = 19.8 + self._rng.gauss(0, 0.6)

        return {
            "vibration": round(max(0.1, vibration), 3),
            "temperature": round(max(20.0, temperature), 2),
            "rpm": round(max(0.0, rpm), 1),
            "current": round(max(0.1, current), 3),
        }
