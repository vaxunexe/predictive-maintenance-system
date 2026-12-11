import { useState, useEffect, useCallback, useRef } from 'react';
import * as api from '../services/api';
import type { LiveDashboardData, SummaryStats, ModelMetrics, TelemetryReading, AlertItem } from '../types/telemetry';

interface SimulationConfig {
  enabled: boolean;
  profile: 'healthy' | 'degrading' | 'critical' | 'intermittent';
  interval_seconds: number;
}

interface UseTelemetryReturn {
  data: LiveDashboardData | null;
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  simulationConfig: SimulationConfig;
  updateSimulationConfig: (config: Partial<SimulationConfig>) => Promise<void>;
  mode: 'SIMULATION' | 'ESP32';
  setMode: (mode: 'SIMULATION' | 'ESP32') => Promise<void>;
  fetchHistory: (params?: { limit?: number; condition?: string; machine_id?: string }) => Promise<{ readings: TelemetryReading[]; stats: SummaryStats }>;
  fetchModelMetrics: () => Promise<ModelMetrics>;
  fetchAlerts: (params?: { limit?: number; unacknowledged_only?: boolean }) => Promise<{ alerts: AlertItem[] }>;
  acknowledgeAlert: (alertId: number) => Promise<{ acknowledged: boolean; alert_id: number }>;
  clearHistory: () => Promise<{ cleared: boolean }>;
}

export function useTelemetry(pollInterval: number = 2000): UseTelemetryReturn {
  const [data, setData] = useState<LiveDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [simulationConfig, setSimulationConfig] = useState<SimulationConfig>({
    enabled: true,
    profile: 'healthy',
    interval_seconds: 2,
  });
  const [mode, setModeState] = useState<'SIMULATION' | 'ESP32'>('SIMULATION');

  const pollIntervalRef = useRef<number | null>(null);
  const isMountedRef = useRef(true);

  const fetchLiveData = useCallback(async () => {
    try {
      const liveData = await api.fetchLiveDashboard(40);
      if (isMountedRef.current) {
        setData(liveData);
        setSimulationConfig({
          enabled: liveData.simulation.enabled,
          profile: liveData.simulation.profile,
          interval_seconds: liveData.simulation.interval_seconds,
        });
        setModeState(liveData.mode);
        setError(null);
      }
    } catch (err) {
      if (isMountedRef.current) {
        setError(err instanceof Error ? err.message : 'Failed to fetch telemetry data');
      }
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  const refetch = useCallback(async () => {
    await fetchLiveData();
  }, [fetchLiveData]);

  const updateSimulationConfig = useCallback(async (config: Partial<SimulationConfig>) => {
    try {
      const result = await api.configureSimulation(config);
      if (isMountedRef.current) {
        setSimulationConfig((prev) => ({
          ...prev,
          enabled: result.enabled ?? prev.enabled,
          profile: result.profile as 'healthy' | 'degrading' | 'critical' | 'intermittent',
          interval_seconds: result.interval_seconds ?? prev.interval_seconds,
        }));
      }
    } catch (err) {
      throw new Error(err instanceof Error ? err.message : 'Failed to update simulation config');
    }
  }, []);

  const setMode = useCallback(async (newMode: 'SIMULATION' | 'ESP32') => {
    try {
      await api.switchMode(newMode);
      if (isMountedRef.current) {
        setModeState(newMode);
        if (newMode === 'ESP32') {
          setSimulationConfig((prev) => ({ ...prev, enabled: false }));
        }
      }
    } catch (err) {
      throw new Error(err instanceof Error ? err.message : 'Failed to switch mode');
    }
  }, [setSimulationConfig]);

  // Initial fetch and polling
  useEffect(() => {
    isMountedRef.current = true;
    fetchLiveData();

    pollIntervalRef.current = window.setInterval(fetchLiveData, pollInterval);

    return () => {
      isMountedRef.current = false;
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
    };
  }, [fetchLiveData, pollInterval]);

  return {
    data,
    isLoading,
    error,
    refetch,
    simulationConfig,
    updateSimulationConfig,
    mode,
    setMode,
    fetchHistory: api.fetchHistory,
    fetchModelMetrics: api.fetchModelMetrics,
    fetchAlerts: api.fetchAlerts,
    acknowledgeAlert: api.acknowledgeAlert,
    clearHistory: api.clearHistory,
  };
}