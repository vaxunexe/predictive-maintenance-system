import type {
  LiveDashboardData,
  AlertItem,
  TelemetryReading,
  SummaryStats,
  ModelMetrics,
} from '../types/telemetry';

const API_BASE = import.meta.env.VITE_API_BASE || '';

export async function fetchLiveDashboard(limit: number = 40): Promise<LiveDashboardData> {
  const res = await fetch(`${API_BASE}/api/dashboard/live?limit=${limit}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}: Failed to fetch live telemetry`);
  return res.json();
}

export async function fetchHistory(params?: {
  limit?: number;
  condition?: string;
  machine_id?: string;
}): Promise<{ readings: TelemetryReading[]; stats: SummaryStats }> {
  const searchParams = new URLSearchParams();
  if (params?.limit) searchParams.set('limit', params.limit.toString());
  if (params?.condition) searchParams.set('condition', params.condition);
  if (params?.machine_id) searchParams.set('machine_id', params.machine_id);

  const res = await fetch(`${API_BASE}/api/history?${searchParams.toString()}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}: Failed to fetch history`);
  return res.json();
}

export async function fetchAlerts(params?: {
  limit?: number;
  unacknowledged_only?: boolean;
}): Promise<{ alerts: AlertItem[] }> {
  const searchParams = new URLSearchParams();
  if (params?.limit) searchParams.set('limit', params.limit.toString());
  if (params?.unacknowledged_only !== undefined)
    searchParams.set('unacknowledged_only', params.unacknowledged_only.toString());

  const res = await fetch(`${API_BASE}/api/alerts?${searchParams.toString()}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}: Failed to fetch alerts`);
  return res.json();
}

export async function acknowledgeAlert(alertId: number): Promise<{ acknowledged: boolean; alert_id: number }> {
  const res = await fetch(`${API_BASE}/api/alerts/${alertId}/acknowledge`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}: Failed to acknowledge alert`);
  return res.json();
}

export async function fetchModelMetrics(): Promise<ModelMetrics> {
  const res = await fetch(`${API_BASE}/api/model/metrics`);
  if (!res.ok) throw new Error(`HTTP ${res.status}: Failed to fetch model metrics`);
  return res.json();
}

export async function configureSimulation(cfg: {
  enabled?: boolean;
  profile?: 'healthy' | 'degrading' | 'critical' | 'intermittent';
  interval_seconds?: number;
}): Promise<{
  mode: string;
  enabled: boolean;
  profile: string;
  interval_seconds: number;
}> {
  const res = await fetch(`${API_BASE}/api/simulation/config`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cfg),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}: Failed to update simulation config`);
  return res.json();
}

export async function switchMode(mode: 'SIMULATION' | 'ESP32'): Promise<{
  mode: string;
  simulation_enabled: boolean;
}> {
  const res = await fetch(`${API_BASE}/api/mode`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}: Failed to switch mode`);
  return res.json();
}

export async function clearHistory(): Promise<{ cleared: boolean }> {
  const res = await fetch(`${API_BASE}/api/history/clear`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}: Failed to clear history`);
  return res.json();
}
