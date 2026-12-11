'use client';

import { useMemo } from 'react';
import type { PredictionResult } from '../../types/telemetry';
import { StatusBadge } from '../ui/StatusBadge';
import { CompactRiskMeter } from '../charts/RiskMeter';

interface HealthCardProps {
  prediction: PredictionResult | null | undefined;
  anomalyDetected: boolean;
}

const CONDITION_COLORS = {
  Healthy: { bg: 'bg-emerald-500/20', border: 'border-emerald-500/30', text: 'text-emerald-400', dot: 'bg-emerald-400' },
  Warning: { bg: 'bg-amber-500/20', border: 'border-amber-500/30', text: 'text-amber-400', dot: 'bg-amber-400' },
  Critical: { bg: 'bg-red-500/20', border: 'border-red-500/30', text: 'text-red-400', dot: 'bg-red-400' },
};

export function HealthCard({ prediction, anomalyDetected }: HealthCardProps) {
  if (!prediction?.condition) return null;

  const condition = prediction.condition;
  const colors = CONDITION_COLORS[condition];

  const probabilities = useMemo(() => [
    { key: 'Healthy', label: 'HEALTHY', value: prediction.class_probabilities.Healthy, color: 'emerald' },
    { key: 'Warning', label: 'WARNING', value: prediction.class_probabilities.Warning, color: 'amber' },
    { key: 'Critical', label: 'CRITICAL', value: prediction.class_probabilities.Critical, color: 'red' },
  ], [prediction.class_probabilities]);

  return (
    <div className="glass-card-accent p-6 h-full flex flex-col">
      <div className="flex items-center justify-between mb-6">
        <span className="metric-label text-white">AI CONDITION CLASSIFICATION</span>
        {anomalyDetected && (
          <StatusBadge status="critical" label="ANOMALY DETECTED" size="sm" />
        )}
      </div>

      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 mb-6">
        <div className="flex items-center gap-4">
          <div
            className={`w-3 h-3 rounded-full ${colors.dot} animate-pulse-slow shadow-[0_0_8px_currentColor]`}
            aria-hidden="true"
          />
          <div>
            <div className={`font-display font-bold text-3xl ${colors.text}`}>{condition}</div>
            <div className="text-zinc-500 text-sm mt-0.5">
              Confidence: <span className="font-mono font-bold text-white">{prediction.confidence_pct.toFixed(1)}%</span>
            </div>
          </div>
        </div>

        <CompactRiskMeter risk={prediction.failure_risk_pct} />
      </div>

      {/* Probability Bars */}
      <div className="space-y-3 pt-4 border-t border-zinc-800">
        {probabilities.map((prob) => (
          <div key={prob.key} className="flex items-center gap-3">
            <span className="text-zinc-400 font-mono text-xs w-20">{prob.label}</span>
            <div className="flex-1 h-2 bg-zinc-800 rounded-full overflow-hidden relative">
              <div
                className="h-full rounded-full transition-all duration-700 ease-out"
                style={{
                  width: `${prob.value}%`,
                  backgroundColor: `var(--color-${prob.color})`,
                }}
              />
            </div>
            <span className="font-mono text-sm text-white w-14 text-right">{prob.value.toFixed(1)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}