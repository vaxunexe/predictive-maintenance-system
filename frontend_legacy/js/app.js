const POLL_INTERVAL_MS = 2000;

const state = {
  charts: {},
  simEnabled: true,
  mode: "SIMULATION",
  activeTab: "live",
};

function createLineChart(canvasId, label, color, yLabel) {
  const ctx = document.getElementById(canvasId).getContext("2d");
  return new Chart(ctx, {
    type: "line",
    data: {
      labels: [],
      datasets: [
        {
          label,
          data: [],
          borderColor: color,
          backgroundColor: color + "22",
          borderWidth: 2,
          pointRadius: 2,
          tension: 0.25,
          fill: true,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: {
        legend: { display: false },
      },
      scales: {
        x: {
          ticks: { color: "#5c5047", maxTicksLimit: 7, font: { size: 11 } },
          grid: { color: "rgba(120, 95, 65, 0.14)" },
        },
        y: {
          title: { display: true, text: yLabel, color: "#5c5047", font: { size: 11 } },
          ticks: { color: "#5c5047", font: { size: 11 } },
          grid: { color: "rgba(120, 95, 65, 0.14)" },
        },
      },
    },
  });
}

function initCharts() {
  state.charts.vibration = createLineChart("vibrationChart", "Vibration (mm/s)", "#b45309", "mm/s");
  state.charts.temperature = createLineChart("temperatureChart", "Temperature (°C)", "#d97706", "°C");
  state.charts.rpm = createLineChart("rpmChart", "Speed (RPM)", "#059669", "RPM");
  state.charts.current = createLineChart("currentChart", "Current (A)", "#dc2626", "Amps");
}

function formatShortTime(isoStr) {
  if (!isoStr) return "--";
  const d = new Date(isoStr);
  return Number.isNaN(d.getTime()) ? isoStr : d.toLocaleTimeString([], { hour12: false });
}

function setCardState(cardId, statusElId, level, text) {
  const card = document.getElementById(cardId);
  const statusEl = document.getElementById(statusElId);
  card.classList.remove("state-warning", "state-critical");
  if (level === "warning") card.classList.add("state-warning");
  if (level === "critical") card.classList.add("state-critical");
  statusEl.textContent = text;
}

function updateLiveUI(data) {
  state.mode = data.mode;
  state.simEnabled = data.simulation.enabled;

  const modeBadge = document.getElementById("modeBadge");
  const modeBadgeText = document.getElementById("modeBadgeText");
  const simBanner = document.getElementById("simBanner");
  const modeSelect = document.getElementById("modeSelect");
  const simProfile = document.getElementById("simProfile");
  const toggleSimBtn = document.getElementById("toggleSimBtn");

  modeSelect.value = data.mode;
  simProfile.value = data.simulation.profile;

  if (data.mode === "SIMULATION") {
    modeBadge.className = "mode-badge mode-sim";
    modeBadgeText.textContent = state.simEnabled ? "SIMULATION MODE" : "SIMULATION PAUSED";
    simBanner.classList.remove("hidden");
    toggleSimBtn.disabled = false;
    toggleSimBtn.textContent = state.simEnabled ? "Pause Simulation" : "Resume Simulation";
  } else {
    modeBadge.className = "mode-badge mode-esp";
    modeBadgeText.textContent = "ESP32 HARDWARE MODE";
    simBanner.classList.add("hidden");
    toggleSimBtn.disabled = true;
    toggleSimBtn.textContent = "ESP32 Active";
  }

  const unackCount = (data.alerts || []).filter((a) => !a.acknowledged).length;
  document.getElementById("alertCountBadge").textContent = unackCount;

  const latest = data.latest;
  if (!latest) return;

  document.getElementById("lastUpdated").textContent = formatShortTime(latest.created_at);

  // Health & Probabilities
  const cond = latest.condition || "Healthy";
  const condLower = cond.toLowerCase();
  const healthPill = document.getElementById("healthPill");
  healthPill.className = `health-pill ${condLower}`;
  healthPill.textContent = cond;

  document.getElementById("confidenceValue").textContent = `${latest.confidence_pct.toFixed(1)}%`;

  const anomalyTag = document.getElementById("anomalyTag");
  if (latest.is_anomaly) {
    anomalyTag.classList.remove("hidden");
  } else {
    anomalyTag.classList.add("hidden");
  }
  document.getElementById("anomalyScoreText").textContent = `ISO Score: ${latest.anomaly_score.toFixed(3)}`;

  const probs = latest.class_probabilities || {};
  const pH = probs.Healthy || 0;
  const pW = probs.Warning || 0;
  const pC = probs.Critical || 0;

  document.getElementById("probHealthy").style.width = `${pH}%`;
  document.getElementById("probHealthyText").textContent = `${pH.toFixed(1)}%`;
  document.getElementById("probWarning").style.width = `${pW}%`;
  document.getElementById("probWarningText").textContent = `${pW.toFixed(1)}%`;
  document.getElementById("probCritical").style.width = `${pC}%`;
  document.getElementById("probCriticalText").textContent = `${pC.toFixed(1)}%`;

  // Failure Risk Meter
  const risk = latest.failure_risk_pct;
  document.getElementById("riskValue").textContent = `${risk.toFixed(1)}%`;
  const riskFill = document.getElementById("riskMeterFill");
  riskFill.style.width = `${risk}%`;
  const riskCaption = document.getElementById("riskCaption");
  if (risk >= 65) {
    riskFill.style.backgroundColor = "var(--critical)";
    riskCaption.textContent = "High Failure Risk";
    riskCaption.style.color = "var(--critical)";
  } else if (risk >= 30) {
    riskFill.style.backgroundColor = "var(--warning)";
    riskCaption.textContent = "Elevated Risk";
    riskCaption.style.color = "var(--warning)";
  } else {
    riskFill.style.backgroundColor = "var(--healthy)";
    riskCaption.textContent = "Low Risk";
    riskCaption.style.color = "var(--healthy)";
  }

  // Sensor KPI Cards
  const t = data.thresholds;
  document.getElementById("valVibration").textContent = latest.vibration.toFixed(2);
  if (latest.vibration >= t.vibration.critical_high) {
    setCardState("card-vibration", "statusVibration", "critical", "Critical Vibration");
  } else if (latest.vibration >= t.vibration.warning_high) {
    setCardState("card-vibration", "statusVibration", "warning", "Elevated Vibration");
  } else {
    setCardState("card-vibration", "statusVibration", "normal", "Normal");
  }

  document.getElementById("valTemperature").textContent = latest.temperature.toFixed(1);
  if (latest.temperature >= t.temperature.critical_high) {
    setCardState("card-temperature", "statusTemperature", "critical", "Overheating");
  } else if (latest.temperature >= t.temperature.warning_high) {
    setCardState("card-temperature", "statusTemperature", "warning", "Warm");
  } else {
    setCardState("card-temperature", "statusTemperature", "normal", "Normal");
  }

  document.getElementById("valRpm").textContent = latest.rpm.toFixed(0);
  if (latest.rpm <= t.rpm.critical_low || latest.rpm >= t.rpm.critical_high) {
    setCardState("card-rpm", "statusRpm", "critical", "Critical Speed Fault");
  } else if (latest.rpm <= t.rpm.warning_low || latest.rpm >= t.rpm.warning_high) {
    setCardState("card-rpm", "statusRpm", "warning", "Speed Deviation");
  } else {
    setCardState("card-rpm", "statusRpm", "normal", "Nominal");
  }

  document.getElementById("valCurrent").textContent = latest.current.toFixed(2);
  if (latest.current >= t.current.critical_high) {
    setCardState("card-current", "statusCurrent", "critical", "Overcurrent");
  } else if (latest.current >= t.current.warning_high || latest.current <= t.current.warning_low) {
    setCardState("card-current", "statusCurrent", "warning", "Abnormal Current");
  } else {
    setCardState("card-current", "statusCurrent", "normal", "Normal");
  }

  // Update Charts
  const series = data.series || [];
  const labels = series.map((r) => formatShortTime(r.created_at));
  const mapChart = [
    ["vibration", series.map((r) => r.vibration)],
    ["temperature", series.map((r) => r.temperature)],
    ["rpm", series.map((r) => r.rpm)],
    ["current", series.map((r) => r.current)],
  ];
  for (const [key, values] of mapChart) {
    const ch = state.charts[key];
    ch.data.labels = labels;
    ch.data.datasets[0].data = values;
    ch.update("none");
  }
}

async function fetchLiveDashboard() {
  try {
    const res = await fetch("/api/dashboard/live?limit=40");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    updateLiveUI(data);
    if (state.activeTab === "alerts") {
      renderAlertsTable(data.alerts || []);
    }
  } catch (err) {
    console.error("Failed to fetch live dashboard:", err);
  }
}

async function fetchHistory() {
  const condition = document.getElementById("historyFilter").value;
  const qs = condition ? `?limit=100&condition=${encodeURIComponent(condition)}` : "?limit=100";
  try {
    const res = await fetch(`/api/history${qs}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    const s = data.stats;
    document.getElementById("statTotal").textContent = s.total_readings;
    document.getElementById("statVib").textContent = `${s.avg_vibration} / ${s.max_vibration} mm/s`;
    document.getElementById("statTemp").textContent = `${s.avg_temperature} / ${s.max_temperature} °C`;
    document.getElementById("statRisk").textContent = `${s.avg_failure_risk}%`;
    document.getElementById("statAnomalies").textContent = s.anomaly_count;

    const tbody = document.getElementById("historyTableBody");
    tbody.innerHTML = data.readings
      .map(
        (r) => `
      <tr>
        <td class="mono">${formatShortTime(r.created_at)}</td>
        <td class="mono">${r.source}</td>
        <td class="mono">${r.vibration.toFixed(2)} mm/s</td>
        <td class="mono">${r.temperature.toFixed(1)} °C</td>
        <td class="mono">${r.rpm.toFixed(0)}</td>
        <td class="mono">${r.current.toFixed(2)} A</td>
        <td><span class="pill-sm ${r.condition.toLowerCase()}">${r.condition}</span></td>
        <td class="mono">${r.failure_risk_pct.toFixed(1)}%</td>
        <td class="mono">${r.confidence_pct.toFixed(1)}%</td>
      </tr>`
      )
      .join("");
  } catch (err) {
    console.error("Failed to fetch history:", err);
  }
}

async function fetchModelMetrics() {
  try {
    const res = await fetch("/api/model/metrics");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const m = await res.json();
    const rf = m.random_forest || {};
    const iso = m.isolation_forest || {};
    const grid = document.getElementById("mlMetricsGrid");
    grid.innerHTML = `
      <div class="ml-metric-pill"><span class="label">RF Accuracy</span><span class="value mono">${((rf.accuracy || 0) * 100).toFixed(2)}%</span></div>
      <div class="ml-metric-pill"><span class="label">RF F1 (Weighted)</span><span class="value mono">${((rf.f1_weighted || 0) * 100).toFixed(2)}%</span></div>
      <div class="ml-metric-pill"><span class="label">RF Precision</span><span class="value mono">${((rf.precision_weighted || 0) * 100).toFixed(2)}%</span></div>
      <div class="ml-metric-pill"><span class="label">Isolation Forest F1</span><span class="value mono">${((iso.anomaly_f1 || 0) * 100).toFixed(2)}%</span></div>
      <div class="ml-metric-pill"><span class="label">Dataset Samples</span><span class="value mono">${m.dataset_rows || 0}</span></div>
    `;
  } catch (err) {
    console.error("Failed to load model metrics:", err);
  }
}

function renderAlertsTable(alerts) {
  const tbody = document.getElementById("alertsTableBody");
  if (!alerts.length) {
    tbody.innerHTML = `<tr><td colspan="6" class="meta-label">No alerts recorded yet.</td></tr>`;
    return;
  }
  tbody.innerHTML = alerts
    .map(
      (a) => `
    <tr>
      <td class="mono">${formatShortTime(a.created_at)}</td>
      <td><span class="pill-sm ${a.severity.toLowerCase()}">${a.severity}</span></td>
      <td>${a.category}</td>
      <td>${a.message}</td>
      <td>${a.recommendation}</td>
      <td>
        ${
          a.acknowledged
            ? `<span class="meta-label">Acknowledged</span>`
            : `<button class="btn btn-outline btn-sm" onclick="ackAlert(${a.id})">Acknowledge</button>`
        }
      </td>
    </tr>`
    )
    .join("");
}

async function fetchAlerts() {
  try {
    const res = await fetch("/api/alerts?limit=50");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    renderAlertsTable(data.alerts || []);
  } catch (err) {
    console.error("Failed to fetch alerts:", err);
  }
}

window.ackAlert = async function ackAlert(alertId) {
  try {
    const res = await fetch(`/api/alerts/${alertId}/acknowledge`, { method: "POST" });
    if (res.ok) {
      await fetchAlerts();
      await fetchLiveDashboard();
    }
  } catch (err) {
    console.error("Failed to acknowledge alert:", err);
  }
};

function setupControls() {
  // Tabs
  document.querySelectorAll(".nav-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".nav-tab").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      const tab = btn.dataset.tab;
      state.activeTab = tab;
      document.getElementById(`tab-${tab}`).classList.add("active");
      if (tab === "history") {
        fetchHistory();
        fetchModelMetrics();
      } else if (tab === "alerts") {
        fetchAlerts();
      }
    });
  });

  // Simulation Profile
  document.getElementById("simProfile").addEventListener("change", async (e) => {
    await fetch("/api/simulation/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile: e.target.value }),
    });
    await fetchLiveDashboard();
  });

  // Pause/Resume Simulation
  document.getElementById("toggleSimBtn").addEventListener("click", async () => {
    await fetch("/api/simulation/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: !state.simEnabled }),
    });
    await fetchLiveDashboard();
  });

  // Mode Switch (Simulation vs ESP32)
  document.getElementById("modeSelect").addEventListener("change", async (e) => {
    await fetch("/api/mode", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: e.target.value }),
    });
    await fetchLiveDashboard();
  });

  document.getElementById("historyFilter").addEventListener("change", fetchHistory);
  document.getElementById("refreshHistoryBtn").addEventListener("click", fetchHistory);
  document.getElementById("refreshAlertsBtn").addEventListener("click", fetchAlerts);
}

document.addEventListener("DOMContentLoaded", () => {
  initCharts();
  setupControls();
  fetchLiveDashboard();
  setInterval(fetchLiveDashboard, POLL_INTERVAL_MS);
});
