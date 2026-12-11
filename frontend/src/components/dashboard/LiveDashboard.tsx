'use client';

import { useEffect, useState, useCallback } from 'react';
import { useTelemetry } from '../../hooks/useTelemetry';
import { KPICard } from '../ui/KPICard';
import { HealthCard } from './HealthCard';
import { VibrationChart, TemperatureChart, RPMChart, CurrentChart } from '../charts/TelemetryChart';
import { Card, CardHeader } from '../ui/Card';
import { Button } from '../ui/Button';
import { Select } from '../ui/Select';
import { AlertTriangle, Pause, Play, Download } from 'lucide-react';
import type { LiveDashboardData, PredictionResult } from '../../types/telemetry';

const SIM_PROFILES: { value: string; label: string }[] = [
  { value: 'healthy', label: 'Healthy Operation' },
  { value: 'degrading', label: 'Progressive Degradation' },
  { value: 'critical', label: 'Critical Fault' },
  { value: 'intermittent', label: 'Intermittent Spikes' },
];

const MODE_OPTIONS: { value: string; label: string }[] = [
  { value: 'SIMULATION', label: 'Simulation (Synthetic)' },
  { value: 'ESP32', label: 'ESP32 Hardware' },
];

export function LiveDashboard() {
  const {
    data,
    isLoading,
    error,
    refetch,
    simulationConfig,
    updateSimulationConfig,
    mode,
    setMode,
  } = useTelemetry();

  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  useEffect(() => {
    if (data?.latest) {
      setLastUpdated(new Date());
    }
  }, [data?.latest]);

  const handleSimProfileChange = useCallback(async (profile: string) => {
    await updateSimulationConfig({ profile: profile as 'healthy' | 'degrading' | 'critical' | 'intermittent' });
  }, [updateSimulationConfig]);

  const handleToggleSim = useCallback(async () => {
    await updateSimulationConfig({ enabled: !simulationConfig.enabled });
  }, [updateSimulationConfig, simulationConfig.enabled]);

  const handleModeChange = useCallback(async (newMode: string) => {
    await setMode(newMode as 'SIMULATION' | 'ESP32');
  }, [setMode]);

  if (isLoading && !data) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-yellow-500/30 border-t-yellow-500 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-zinc-400">Initializing telemetry systems...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="glass-card p-8 text-center">
        <AlertTriangle className="w-12 h-12 text-red-400 mx-auto mb-4" />
        <h3 className="text-xl font-semibold mb-2">Failed to load telemetry</h3>
        <p className="text-zinc-400 mb-6">{error}</p>
        <Button onClick={refetch}>Retry Connection</Button>
      </div>
    );
  }

  const latest = data?.latest;
  const series = data?.series || [];
  const thresholds = data?.thresholds;
  const alerts = data?.alerts || [];

  // Build prediction object from latest reading
  const prediction: PredictionResult | null | undefined = latest ? {
    condition: latest.condition,
    failure_risk_pct: latest.failure_risk_pct,
    confidence_pct: latest.confidence_pct,
    is_anomaly: latest.is_anomaly,
    anomaly_score: latest.anomaly_score,
    class_probabilities: latest.class_probabilities,
  } : undefined;

  const vibrationStatus = latest?.vibration
    ? latest.vibration >= (thresholds?.vibration.critical_high ?? 7.1)
      ? 'critical'
      : latest.vibration >= (thresholds?.vibration.warning_high ?? 4.5)
      ? 'warning'
      : 'healthy'
    : 'healthy';

  const tempStatus = latest?.temperature
    ? latest.temperature >= (thresholds?.temperature.critical_high ?? 85)
      ? 'critical'
      : latest.temperature >= (thresholds?.temperature.warning_high ?? 70)
      ? 'warning'
      : 'healthy'
    : 'healthy';

  const rpmStatus = latest?.rpm
    ? latest.rpm <= (thresholds?.rpm.critical_low ?? 1200) || latest.rpm >= (thresholds?.rpm.critical_high ?? 1650)
      ? 'critical'
      : latest.rpm <= (thresholds?.rpm.warning_low ?? 1350) || latest.rpm >= (thresholds?.rpm.warning_high ?? 1580)
      ? 'warning'
      : 'healthy'
    : 'healthy';

  const currentStatus = latest?.current
    ? latest.current >= (thresholds?.current.critical_high ?? 18)
      ? 'critical'
      : latest.current >= (thresholds?.current.warning_high ?? 14.5) || latest.current <= (thresholds?.current.warning_low ?? 5)
      ? 'warning'
      : 'healthy'
    : 'healthy';

  return (
    <div className="space-y-6">
      {/* Simulation Banner */}
      {mode === 'SIMULATION' && simulationConfig.enabled && (
        <div className="glass-card border-yellow-500/30 bg-yellow-500/5 p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-yellow-400" aria-hidden="true" />
            <div>
              <p className="font-semibold text-yellow-300">Simulation Mode Active</p>
              <p className="text-sm text-zinc-400">
                Generating synthetic motor telemetry for testing & demonstration.
                Simulated AI predictions are not validated real-world failure predictions.
              </p>
            </div>
          </div>
          <span className="font-mono text-xs text-zinc-500 px-3 py-1 bg-zinc-800 rounded">
            Profile: {simulationConfig.profile}
          </span>
        </div>
      )}

      {/* Header Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl lg:text-3xl tracking-tight text-white">
            Live Machine Health
          </h1>
          <p className="text-zinc-400 text-sm mt-1">
            Real-time sensor fusion · Random Forest classification · Isolation Forest anomaly detection
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {mode === 'SIMULATION' && simulationConfig.enabled && (
            <>
              <Select
                value={simulationConfig.profile}
                onChange={(e) => handleSimProfileChange(e.target.value)}
                options={SIM_PROFILES}
                className="w-auto min-w-[200px]"
              />
              <Button
                variant="secondary"
                size="sm"
                onClick={handleToggleSim}
                icon={simulationConfig.enabled ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              >
                {simulationConfig.enabled ? 'Pause' : 'Resume'}
              </Button>
            </>
          )}

          <Select
            value={mode}
            onChange={(e) => handleModeChange(e.target.value)}
            options={MODE_OPTIONS}
            className="w-auto min-w-[180px]"
            disabled={mode === 'ESP32' && simulationConfig.enabled}
          />

          <Button variant="secondary" size="sm" icon={<Download className="w-4 h-4" />}>
            <a href="/api/export/csv" download className="flex items-center gap-2">
              Export CSV
            </a>
          </Button>

          <div className="flex items-center gap-2 px-3 py-2 bg-zinc-800/50 border border-zinc-700 rounded-lg">
            <div
              className={`w-2 h-2 rounded-full animate-pulse-slow ${
                mode === 'SIMULATION' ? 'bg-emerald-400' : 'bg-blue-400'
              }`}
            />
            <span className="font-mono text-xs text-zinc-300">
              {mode === 'SIMULATION' ? (simulationConfig.enabled ? 'LIVE' : 'PAUSED') : 'ESP32'}
            </span>
            <span className="text-zinc-500 text-xs">·</span>
            <span className="font-mono text-xs text-zinc-400">
              {lastUpdated ? lastUpdated.toLocaleTimeString() : '--:--:--'}
            </span>
          </div>
        </div>
      </div>

      {/* AI Health & Risk Column + KPI Grid */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left Column: AI Health & Risk */}
        <div className="lg:col-span-5 space-y-6">
          <HealthCard
            prediction={prediction}
            anomalyDetected={latest?.is_anomaly ?? false}
          />
        </div>

        {/* Right Column: 2x2 KPI Matrix */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <KPICard
            title="VIBRATION (RMS)"
            value={latest?.vibration?.toFixed(2) ?? '--'}
            unit="mm/s"
            status={vibrationStatus}
            statusLabel={
              vibrationStatus === 'critical'
                ? 'Critical Vibration'
                : vibrationStatus === 'warning'
                ? 'Elevated Vibration'
                : 'Normal'
            }
            limit={`Warn ≥ ${thresholds?.vibration.warning_high ?? 4.5} | Crit ≥ ${thresholds?.vibration.critical_high ?? 7.1}`}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            }
          />

          <KPICard
            title="MOTOR TEMPERATURE"
            value={latest?.temperature?.toFixed(1) ?? '--'}
            unit="°C"
            status={tempStatus}
            statusLabel={
              tempStatus === 'critical'
                ? 'Overheating'
                : tempStatus === 'warning'
                ? 'Elevated Temperature'
                : 'Normal'
            }
            limit={`Warn ≥ ${thresholds?.temperature.warning_high ?? 70} | Crit ≥ ${thresholds?.temperature.critical_high ?? 85}`}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
            }
          />

          <KPICard
            title="MOTOR SPEED"
            value={latest?.rpm?.toFixed(0) ?? '--'}
            unit="RPM"
            status={rpmStatus}
            statusLabel={
              rpmStatus === 'critical'
                ? 'Critical Speed Fault'
                : rpmStatus === 'warning'
                ? 'Speed Deviation'
                : 'Nominal'
            }
            limit={`Nominal: ${thresholds?.rpm.warning_low ?? 1350}–${thresholds?.rpm.warning_high ?? 1580}`}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            }
          />

          <KPICard
            title="PHASE CURRENT"
            value={latest?.current?.toFixed(2) ?? '--'}
            unit="A"
            status={currentStatus}
            statusLabel={
              currentStatus === 'critical'
                ? 'Overcurrent'
                : currentStatus === 'warning'
                ? 'Abnormal Current'
                : 'Normal'
            }
            limit={`Warn ≥ ${thresholds?.current.warning_high ?? 14.5} | Crit ≥ ${thresholds?.current.critical_high ?? 18}`}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            }
          />
        </div>
      </div>

      {/* 2x2 Real-Time Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-0 overflow-hidden">
          <CardHeader title="VIBRATION TELEMETRY" subtitle="mm/s RMS velocity" />
          <div className="p-6 pt-0">
            <VibrationChart
              data={series}
              thresholds={{
                warning: thresholds?.vibration.warning_high,
                critical: thresholds?.vibration.critical_high,
              }}
            />
          </div>
        </Card>

        <Card className="p-0 overflow-hidden">
          <CardHeader title="THERMAL PROFILE" subtitle="Stator/bearing temperature" />
          <div className="p-6 pt-0">
            <TemperatureChart
              data={series}
              thresholds={{
                warning: thresholds?.temperature.warning_high,
                critical: thresholds?.temperature.critical_high,
              }}
            />
          </div>
        </Card>

        <Card className="p-0 overflow-hidden">
          <CardHeader title="SHAFT SPEED" subtitle="Rotational velocity" />
          <div className="p-6 pt-0">
            <RPMChart
              data={series}
              thresholds={{
                warning_low: thresholds?.rpm.warning_low,
                warning_high: thresholds?.rpm.warning_high,
                critical_low: thresholds?.rpm.critical_low,
                critical_high: thresholds?.rpm.critical_high,
              }}
            />
          </div>
        </Card>

        <Card className="p-0 overflow-hidden">
          <CardHeader title="PHASE CURRENT" subtitle="Motor current draw" />
          <div className="p-6 pt-0">
            <CurrentChart
              data={series}
              thresholds={{
                warning: thresholds?.current.warning_high,
                critical: thresholds?.current.critical_high,
              }}
            />
          </div>
        </Card>
      </div>
    </div>
  );
}