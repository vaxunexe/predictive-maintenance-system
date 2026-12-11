'use client';

import { useEffect, useState, useCallback } from 'react';
import { useTelemetry } from '../../hooks/useTelemetry';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { StatusBadge } from '../ui/StatusBadge';
import { RefreshCw, Bell, CheckCheck, AlertTriangle, Zap } from 'lucide-react';
import type { AlertItem } from '../../types/telemetry';

export function AlertDashboard() {
  const {
    fetchAlerts,
    acknowledgeAlert,
    data: liveData,
  } = useTelemetry();

  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAlerts = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await fetchAlerts({ limit: 100 });
      setAlerts(data.alerts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load alerts');
    } finally {
      setIsLoading(false);
    }
  }, [fetchAlerts]);

  const handleAcknowledge = async (alertId: number) => {
    try {
      await acknowledgeAlert(alertId);
      loadAlerts();
    } catch (err) {
      alert('Failed to acknowledge alert');
    }
  };

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  // Also update when live data refreshes
  useEffect(() => {
    if (liveData?.alerts) {
      setAlerts(liveData.alerts);
    }
  }, [liveData?.alerts]);

  const criticalCount = alerts.filter((a) => a.severity === 'Critical').length;
  const warningCount = alerts.filter((a) => a.severity === 'Warning').length;

  const formatTime = (isoStr: string) => {
    const d = new Date(isoStr);
    return isNaN(d.getTime()) ? isoStr : d.toLocaleString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit', year: 'numeric', month: 'short', day: 'numeric' });
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'Vibration':
        return <Zap className="w-4 h-4" />;
      case 'Temperature':
        return <AlertTriangle className="w-4 h-4" />;
      case 'Speed (RPM)':
        return <AlertTriangle className="w-4 h-4" />;
      case 'Current':
        return <Zap className="w-4 h-4" />;
      case 'AI Anomaly':
        return <Bell className="w-4 h-4" />;
      default:
        return <AlertTriangle className="w-4 h-4" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl lg:text-3xl tracking-tight text-white">
            Alert Center
          </h1>
          <p className="text-zinc-400 text-sm mt-1">
            Threshold violations, AI anomaly flags &amp; maintenance recommendations
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-4 px-4 py-2 bg-zinc-800/50 border border-zinc-700 rounded-lg">
            <div className="flex items-center gap-1.5 text-red-400">
              <AlertTriangle className="w-4 h-4" />
              <span className="font-mono font-semibold">{criticalCount}</span>
            </div>
            <div className="w-px h-6 bg-zinc-700 mx-2" />
            <div className="flex items-center gap-1.5 text-amber-400">
              <AlertTriangle className="w-4 h-4" />
              <span className="font-mono font-semibold">{warningCount}</span>
            </div>
            <div className="w-px h-6 bg-zinc-700 mx-2" />
            <div className="flex items-center gap-1.5 text-emerald-400">
              <CheckCheck className="w-4 h-4" />
              <span className="font-mono font-semibold">{alerts.filter((a) => a.acknowledged).length}</span>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={loadAlerts} icon={<RefreshCw className="w-4 h-4" />}>
            Refresh Alerts
          </Button>
        </div>
      </div>

      {/* Alerts Table */}
      <Card className="p-0 overflow-hidden">
        <div className="p-6 pt-0 overflow-x-auto">
          {isLoading && alerts.length === 0 ? (
            <div className="flex items-center justify-center h-64">
              <div className="w-8 h-8 border-4 border-yellow-500/30 border-t-yellow-500 rounded-full animate-spin" />
            </div>
          ) : error ? (
            <div className="text-center py-12 text-red-400">{error}</div>
          ) : alerts.length === 0 ? (
            <div className="text-center py-16">
              <Bell className="w-16 h-16 text-zinc-600 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-zinc-400 mb-2">No alerts recorded</h3>
              <p className="text-zinc-500">All systems operating within nominal parameters</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-800 text-zinc-500 text-xs uppercase tracking-wider">
                  <th className="text-left pb-3 pr-4 font-mono w-10">#</th>
                  <th className="text-left pb-3 pr-4">Time (UTC)</th>
                  <th className="text-left pb-3 pr-4">Severity</th>
                  <th className="text-left pb-3 pr-4">Category</th>
                  <th className="text-left pb-3 pr-4">Alert Message</th>
                  <th className="text-left pb-3 pr-4">Recommendation</th>
                  <th className="text-left pb-3 pr-4 w-10">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/50">
                {alerts.map((alert) => (
                  <tr
                    key={alert.id}
                    className={`hover:bg-zinc-800/30 transition-colors ${
                      !alert.acknowledged ? 'bg-zinc-800/20' : ''
                    }`}
                  >
                    <td className="py-4 font-mono text-zinc-500">{alert.id}</td>
                    <td className="py-4 font-mono text-zinc-400">{formatTime(alert.created_at)}</td>
                    <td className="py-4">
                      <StatusBadge
                        status={alert.severity.toLowerCase() as 'warning' | 'critical'}
                        label={alert.severity}
                        size="sm"
                      />
                    </td>
                    <td className="py-4 flex items-center gap-2 text-zinc-300">
                      {getCategoryIcon(alert.category)}
                      <span className="font-medium">{alert.category}</span>
                    </td>
                    <td className="py-4 text-white max-w-md truncate block" title={alert.message}>
                      {alert.message}
                    </td>
                    <td className="py-4 text-zinc-400 max-w-md truncate block" title={alert.recommendation}>
                      {alert.recommendation}
                    </td>
                    <td className="py-4">
                      {alert.acknowledged ? (
                        <span className="flex items-center gap-1.5 text-emerald-400 text-xs font-medium">
                          <CheckCheck className="w-3.5 h-3.5" />
                          Acknowledged
                        </span>
                      ) : (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleAcknowledge(alert.id)}
                          className="w-full"
                        >
                          Acknowledge
                        </Button>
                      )}
                    </td>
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