"""Integration tests for FastAPI endpoints, SQLite persistence, alerts, and CSV export."""

from fastapi.testclient import TestClient
from backend.main import app, state


def test_api_end_to_end() -> None:
    with TestClient(app) as client:
        # 1. Health check
        r = client.get("/api/health")
        assert r.status_code == 200
        assert r.json()["status"] == "ok"
        assert r.json()["models_loaded"] is True

        # 2. Ingest a critical ESP32 reading
        payload = {
            "machine_id": "MOTOR-TEST-01",
            "vibration": 9.8,
            "temperature": 95.0,
            "rpm": 1150.0,
            "current": 22.0,
            "source": "ESP32",
        }
        ingest = client.post("/api/sensors/ingest", json=payload)
        assert ingest.status_code == 201
        body = ingest.json()
        assert body["prediction"]["condition"] == "Critical"
        assert body["prediction"]["failure_risk_pct"] >= 70.0
        assert len(body["alerts_triggered"]) >= 1

        # 3. Live dashboard endpoint
        live = client.get("/api/dashboard/live?limit=20")
        assert live.status_code == 200
        live_json = live.json()
        assert live_json["latest"] is not None
        assert len(live_json["alerts"]) >= 1

        # 4. Acknowledge the first alert
        alert_id = live_json["alerts"][0]["id"]
        ack = client.post(f"/api/alerts/{alert_id}/acknowledge")
        assert ack.status_code == 200
        assert ack.json()["acknowledged"] is True

        # 5. CSV export
        csv_resp = client.get("/api/export/csv")
        assert csv_resp.status_code == 200
        assert "text/csv" in csv_resp.headers["content-type"]
        assert "vibration_mm_s" in csv_resp.text

        # 6. Mode switch
        mode_resp = client.post("/api/mode", json={"mode": "ESP32"})
        assert mode_resp.status_code == 200
        assert mode_resp.json()["mode"] == "ESP32"
        # Restore SIMULATION mode
        client.post("/api/mode", json={"mode": "SIMULATION"})
        assert state.mode == "SIMULATION"
