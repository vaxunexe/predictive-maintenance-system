'use client';

import { useEffect, useState, useCallback } from 'react';
import { useTelemetry } from '../../hooks/useTelemetry';
import { Card, CardHeader } from '../ui/Card';
import { Button } from '../ui/Button';
import { Select } from '../ui/Select';
import { StatusBadge } from '../ui/StatusBadge';
import { RefreshCw, TrendingUp, Database, AlertTriangle, Zap } from 'lucide-react';
import type { TelemetryReading, SummaryStats, ModelMetrics } from '../../types/telemetry';

const CONDITION_FILTERS: { value: string; label: string }[] = [
  { value: '', label: 'All Conditions' },
  { value: 'Healthy', label: 'Healthy' },
  { value: 'Warning', label: 'Warning' },
  { value: 'Critical', label: 'Critical' },
];

export function HistoryDashboard() {
  const {
    fetchHistory,
    fetchModelMetrics,
    clearHistory: apiClearHistory,
  } = useTelemetry();

  const [historyData, setHistoryData] = useState<{ readings: TelemetryReading[]; stats: SummaryStats } | null>(null);
  const [modelMetrics, setModelMetrics] = useState<ModelMetrics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMetrics, setIsLoadingMetrics] = useState(true);
  const [filterCondition, setFilterCondition] = useState('');
  const [error, setError] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await fetchHistory({ limit: 500, condition: filterCondition || undefined });
      setHistoryData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load history');
    } finally {
      setIsLoading(false);
    }
  }, [fetchHistory, filterCondition]);

  const loadModelMetrics = useCallback(async () => {
    try {
      setIsLoadingMetrics(true);
      const metrics = await fetchModelMetrics();
      setModelMetrics(metrics);
    } catch (err) {
      console.error('Failed to load model metrics:', err);
    } finally {
      setIsLoadingMetrics(false);
    }
  }, [fetchModelMetrics]);

  useEffect(() => {
    loadHistory();
    loadModelMetrics();
  }, [loadHistory, loadModelMetrics]);

  const handleClearHistory = async () => {
    if (!confirm('Are you sure you want to clear all telemetry history? This cannot be undone.')) return;
    try {
      await apiClearHistory();
      loadHistory();
    } catch (err) {
      alert('Failed to clear history');
    }
  };

  const formatTime = (isoStr: string) => {
    const d = new Date(isoStr);
    return isNaN(d.getTime()) ? isoStr : d.toLocaleString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit', year: 'numeric', month: 'short', day: 'numeric' });
  };

  const stats = historyData?.stats;
  const readings = historyData?.readings || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl lg:text-3xl tracking-tight text-white">
            Historical Analytics & ML Performance
          </h1>
          <p className="text-zinc-400 text-sm mt-1">
            Aggregated telemetry statistics, model evaluation metrics &amp; audit log
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="secondary" size="sm" onClick={handleClearHistory} icon={<TrendingUp className="w-4 h-4" />}>
            Clear History
          </Button>
          <Button variant="secondary" size="sm" onClick={loadHistory} icon={<RefreshCw className="w-4 h-4" />}>
            Refresh
          </Button>
        </div>
      </div>

      {/* Summary Stats Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          icon={<Database className="w-5 h-5" />}
          label="TOTAL READINGS"
          value={stats?.total_readings.toLocaleString() ?? '--'}
          accent="yellow"
        />
        <StatCard
          icon={<Zap className="w-5 h-5" />}
          label="AVG / MAX VIBRATION"
          value={`${stats?.avg_vibration?.toFixed(2) ?? '--'} / ${stats?.max_vibration?.toFixed(2) ?? '--'} mm/s`}
          accent="amber"
        />
        <StatCard
          icon={<AlertTriangle className="w-5 h-5" />}
          label="AVG / MAX TEMP"
          value={`${stats?.avg_temperature?.toFixed(1) ?? '--'} / ${stats?.max_temperature?.toFixed(1) ?? '--'} °C`}
          accent="red"
        />
        <StatCard
          icon={<TrendingUp className="w-5 h-5" />}
          label="AVG FAILURE RISK"
          value={`${stats?.avg_failure_risk?.toFixed(1) ?? '--'}%`}
          accent="yellow"
        />
        <StatCard
          icon={<AlertTriangle className="w-5 h-5" />}
          label="AI ANOMALIES"
          value={stats?.anomaly_count?.toLocaleString() ?? '--'}
          accent="red"
        />
      </div>

      {/* ML Model Metrics */}
      <Card className="p-0 overflow-hidden">
        <CardHeader
          title="ML MODEL EVALUATION METRICS"
          subtitle={modelMetrics ? `Trained on ${modelMetrics.dataset_rows.toLocaleString()} synthetic samples · ${modelMetrics.trained_at.split('T')[0]}` : 'Loading...'}
        />
        <div className="p-6 pt-0">
          {isLoadingMetrics ? (
            <div className="flex items-center justify-center h-48">
              <div className="w-8 h-8 border-4 border-yellow-500/30 border-t-yellow-500 rounded-full animate-spin" />
            </div>
          ) : modelMetrics ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <MetricPill
                label="RF Accuracy"
                value={`${(modelMetrics.random_forest.accuracy * 100).toFixed(2)}%`}
                icon={<TrendingUp className="w-4 h-4" />}
              />
              <MetricPill
                label="RF F1 (Weighted)"
                value={`${(modelMetrics.random_forest.f1_weighted * 100).toFixed(2)}%`}
                icon={<TrendingUp className="w-4 h-4" />}
              />
              <MetricPill
                label="RF Precision"
                value={`${(modelMetrics.random_forest.precision_weighted * 100).toFixed(2)}%`}
                icon={<TrendingUp className="w-4 h-4" />}
              />
              <MetricPill
                label="Isolation Forest F1"
                value={`${(modelMetrics.isolation_forest.anomaly_f1 * 100).toFixed(2)}%`}
                icon={<Zap className="w-4 h-4" />}
              />
              <MetricPill
                label="Dataset Samples"
                value={modelMetrics.dataset_rows.toLocaleString()}
                icon={<Database className="w-4 h-4" />}
              />
            </div>
          ) : (
            <p className="text-zinc-500 text-center py-8">Failed to load model metrics</p>
          )}
        </div>
      </Card>

      {/* Historical Data Table */}
      <Card className="p-0 overflow-hidden">
        <CardHeader
          title="HISTORICAL TELEMETRY & PREDICTIONS"
          action={
            <Select
              value={filterCondition}
              onChange={(e) => setFilterCondition(e.target.value)}
              options={CONDITION_FILTERS}
              className="w-auto min-w-[180px]"
            />
          }
        />
        <div className="p-6 pt-0 overflow-x-auto">
          {isLoading && !historyData ? (
            <div className="flex items-center justify-center h-64">
              <div className="w-8 h-8 border-4 border-yellow-500/30 border-t-yellow-500 rounded-full animate-spin" />
            </div>
          ) : error ? (
            <div className="text-center py-12 text-red-400">{error}</div>
          ) : readings.length === 0 ? (
            <div className="text-center py-12 text-zinc-500">No telemetry data available</div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-800 text-zinc-500 text-xs uppercase tracking-wider">
                  <th className="text-left pb-3 font-mono">Timestamp (UTC)</th>
                  <th className="text-left pb-3 font-mono">Source</th>
                  <th className="text-right pb-3 font-mono">Vibration</th>
                  <th className="text-right pb-3 font-mono">Temp</th>
                  <th className="text-right pb-3 font-mono">RPM</th>
                  <th className="text-right pb-3 font-mono">Current</th>
                  <th className="text-left pb-3">Condition</th>
                  <th className="text-right pb-3 font-mono">Risk %</th>
                  <th className="text-right pb-3 font-mono">Confidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/50">
                {readings.map((r) => (
                  <tr key={r.id} className="hover:bg-zinc-800/30 transition-colors">
                    <td className="py-3 font-mono text-zinc-400">{formatTime(r.created_at)}</td>
                    <td className="py-3 font-mono text-zinc-400">
                      <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                        r.source === 'SIMULATION' ? 'bg-blue-500/20 text-blue-400' : 'bg-emerald-500/20 text-emerald-400'
                      }`}>
                        {r.source}
                      </span>
                    </td>
                    <td className="py-3 text-right font-mono text-white">{r.vibration.toFixed(2)} mm/s</td>
                    <td className="py-3 text-right font-mono text-white">{r.temperature.toFixed(1)} °C</td>
                    <td className="py-3 text-right font-mono text-white">{r.rpm.toFixed(0)}</td>
                    <td className="py-3 text-right font-mono text-white">{r.current.toFixed(2)} A</td>
                    <td className="py-3">
                      <StatusBadge
                        status={r.condition.toLowerCase() as 'healthy' | 'warning' | 'critical'}
                        label={r.condition}
                        size="sm"
                      />
                    </td>
                    <td className="py-3 text-right font-mono text-white">{r.failure_risk_pct.toFixed(1)}%</td>
                    <td className="py-3 text-right font-mono text-zinc-400">{r.confidence_pct.toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>
    </div>
  );
}

function StatCard({ icon, label, value, accent }: { icon: React.ReactNode; label: string; value: string; accent: 'yellow' | 'amber' | 'red' | 'emerald' | 'blue' }) {
  const accentColors = {
    yellow: 'text-yellow-400',
    amber: 'text-amber-400',
    red: 'text-red-400',
    emerald: 'text-emerald-400',
    blue: 'text-blue-400',
  };
  const bgColors = {
    yellow: 'bg-yellow-500/10',
    amber: 'bg-amber-500/10',
    red: 'bg-red-500/10',
    emerald: 'bg-emerald-500/10',
    blue: 'bg-blue-500/10',
  };

  return (
    <div className="glass-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="metric-label text-white">{label}</p>
          <p className="font-display font-bold text-2xl font-mono mt-1 text-white">{value}</p>
        </div>
        <div className={`${bgColors[accent]} ${accentColors[accent]} p-3 rounded-xl shrink-0`}>
          {icon}
        </div>
      </div>
    </div>
  );
}

function MetricPill({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="glass-card p-4 text-center">
      <div className="flex items-center justify-center gap-2 text-yellow-400 mb-2">{icon}</div>
      <p className="metric-label text-white">{label}</p>
      <p className="font-display font-bold text-2xl font-mono text-yellow-300 mt-1">{value}</p>
    </div>
  );
}