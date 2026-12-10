# AI-Powered Predictive Maintenance and Machine Health Monitoring System

An industry-oriented full-stack IoT and Machine Learning application that continuously monitors 3-phase industrial motor telemetry (vibration, temperature, shaft speed/RPM, and phase current), predicts machine health (`Healthy`, `Warning`, `Critical`), detects anomalous operating patterns, estimates failure risk, and provides actionable maintenance recommendations.

> **Important Note on Simulation Mode:**  
> This project includes a built-in **Simulation Mode** that generates synthetic motor telemetry so the entire system can run, train, and be demonstrated without physical hardware. **Simulated predictions are for testing and demonstration only and are not validated real-world failure predictions.**

---

## System Architecture

```
+-----------------------+        HTTP POST /api/sensors/ingest        +-----------------------------+
|  ESP32 Sensor Node    | ------------------------------------------> |                             |
| (Vib, Temp, RPM, Amp) |                                             |     FastAPI Backend         |
+-----------------------+                                             |  - Pydantic Validation      |
                                                                      |  - ML Inference Engine      |
+-----------------------+        Background Async Loop                |    * Random Forest          |
|  Motor Simulator      | ------------------------------------------> |    * Isolation Forest       |
| (Healthy/Degrad/Crit) |                                             |  - Alert & Rec Engine       |
+-----------------------+                                             +--------------+--------------+
                                                                                     |
                                                                                     v
+-----------------------+        REST Polling (2s) / CSV Export       +-----------------------------+
|  Industrial Dashboard | <------------------------------------------ |     SQLite Database         |
| (HTML/CSS/JS/Chart.js)|                                             |  - sensor_readings          |
+-----------------------+                                             |  - alerts                   |
                                                                      +-----------------------------+
```

### Component Overview
1. **IoT / Telemetry Ingestion (`iot/esp32_sensor_node/`, `backend/simulator.py`)**:
   - **Simulation Mode**: Generates realistic 3-phase induction motor telemetry across 4 profiles (`healthy`, `degrading`, `critical`, `intermittent`).
   - **ESP32 Hardware Mode**: Arduino/ESP32 sketch reads analog/interrupt sensors and streams JSON payloads via HTTP POST to `/api/sensors/ingest`.
2. **AI Prediction Engine (`ml/`, `backend/ml_engine.py`)**:
   - **Random Forest Classifier**: Classifies machine state into `Healthy`, `Warning`, or `Critical` with class probabilities and prediction confidence.
   - **Isolation Forest**: Unsupervised anomaly detector trained on the healthy operating envelope to flag out-of-distribution multi-sensor behavior.
   - **Failure Risk Estimator**: Combines class probabilities and anomaly flags into a 0–100% failure risk score.
3. **Alert Engine (`backend/alert_engine.py`)**:
   - Evaluates ISO 10816-inspired vibration limits, thermal limits, speed deviations, electrical current limits, and AI anomaly flags, emitting maintenance recommendations with deduplication cooldowns.
4. **Database & Data Management (`backend/database.py`)**:
   - SQLite (WAL mode) storing `sensor_readings` and `alerts`, supporting historical filtering, summary statistics, and one-click CSV report export (`/api/export/csv`).
5. **Industrial Dark Dashboard (`frontend/`)**:
   - Built with HTML, CSS, JavaScript, and Chart.js featuring live KPI cards, real-time graphs, failure risk meter, historical analytics, ML evaluation metrics, and alert management.

---

## Folder Structure

```
├── backend/
│   ├── __init__.py
│   ├── main.py              # FastAPI app, lifespan, API endpoints, static serving
│   ├── config.py            # Paths, sensor thresholds, nominal limits
│   ├── database.py          # SQLite schema & CRUD operations
│   ├── schemas.py           # Pydantic v2 request/response models
│   ├── simulator.py         # Physics-inspired motor telemetry simulator
│   ├── ml_engine.py         # Real-time Random Forest + Isolation Forest inference
│   └── alert_engine.py      # Threshold + AI anomaly evaluation & recommendations
├── ml/
│   ├── __init__.py
│   ├── generate_dataset.py  # Generates synthetic training & test CSV datasets
│   ├── train_model.py       # Trains, evaluates, and saves ML artifacts
│   ├── data/                # sample_sensor_data.csv, sample_test_cases.csv
│   └── artifacts/           # Saved .joblib models & model_metrics.json
├── frontend/
│   ├── index.html           # Industrial dark-theme dashboard
│   ├── css/styles.css       # Responsive industrial styling
│   └── js/app.js            # Live polling, Chart.js graphs, alerts, CSV export
├── iot/
│   └── esp32_sensor_node/
│       └── esp32_sensor_node.ino  # ESP32 Wi-Fi HTTP JSON client
├── tests/
│   ├── test_ml.py           # ML training & inference tests
│   └── test_api.py          # End-to-end API, DB, alert & CSV tests
├── requirements.txt
└── README.md
```

---

## Installation & Execution

### 1. Create Virtual Environment & Install Dependencies
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### 2. Generate Sample Datasets & Train ML Models
```powershell
python -m ml.generate_dataset
python -m ml.train_model
```
This creates `ml/data/sample_sensor_data.csv`, `ml/data/sample_test_cases.csv`, and saves trained Scikit-learn artifacts + evaluation metrics to `ml/artifacts/`.

### 3. Run the Application Server
```powershell
uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
```
Open your browser and navigate to:
- **Dashboard:** [http://127.0.0.1:8000](http://127.0.0.1:8000)
- **Interactive API Docs (Swagger):** [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)

### 4. Run Automated Tests
```powershell
pytest -v
```

---

## ESP32 Hardware Integration

1. Open `iot/esp32_sensor_node/esp32_sensor_node.ino` in the Arduino IDE (with ESP32 board support installed).
2. Update `WIFI_SSID`, `WIFI_PASSWORD`, and `SERVER_URL` (e.g., `http://<YOUR_PC_LAN_IP>:8000/api/sensors/ingest`).
3. Wire your sensors (Vibration -> GPIO 34, Temperature -> GPIO 35, Current -> GPIO 32, RPM Tachometer -> GPIO 27).
4. Flash the ESP32.
5. In the dashboard top bar, switch **Source** from `Simulation (Synthetic)` to `ESP32 Hardware` (or `POST /api/mode` with `{"mode": "ESP32"}`).
