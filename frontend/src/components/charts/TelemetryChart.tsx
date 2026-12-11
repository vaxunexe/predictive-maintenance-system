'use client';

import { useRef, useMemo } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import type { TooltipProps } from 'recharts';
import type { TelemetryReading } from '../../types/telemetry';

interface TelemetryChartProps {
  data: TelemetryReading[];
  dataKey: keyof TelemetryReading;
  label: string;
  unit: string;
  color: string;
  strokeColor: string;
  thresholds?: {
    warning?: number;
    critical?: number;
  };
  height?: number;
}

const COLORS = {
  vibration: { color: 'rgba(234, 179, 8, 0.15)', stroke: '#eab308' },
  temperature: { color: 'rgba(245, 158, 11, 0.15)', stroke: '#f59e0b' },
  rpm: { color: 'rgba(34, 197, 94, 0.15)', stroke: '#22c55e' },
  current: { color: 'rgba(239, 68, 68, 0.15)', stroke: '#ef4444' },
};

export function TelemetryChart({
  data,
  dataKey,
  label,
  unit,
  color: _color,
  strokeColor,
  thresholds,
  height = 260,
}: TelemetryChartProps) {
  const chartRef = useRef<HTMLDivElement>(null);

  const chartData = useMemo(() => {
    return data.map((d) => ({
      ...d,
      time: new Date(d.created_at).toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit' }),
      [dataKey]: d[dataKey],
    }));
  }, [data, dataKey]);

  const maxDataPoints = 40;
  const displayData = chartData.slice(-maxDataPoints);

  const customTooltip = ({ active, payload, label }: TooltipProps<number, string>) => {
    if (!active || !payload || !payload.length) return null;

    const value = payload[0]?.value ?? 0;
    let statusClass = 'text-emerald-400';
    let statusLabel = 'Normal';

    if (thresholds) {
      if (thresholds.critical && value >= thresholds.critical) {
        statusClass = 'text-red-400';
        statusLabel = 'Critical';
      } else if (thresholds.warning && value >= thresholds.warning) {
        statusClass = 'text-amber-400';
        statusLabel = 'Warning';
      }
    }

    return (
      <div className="bg-zinc-900/95 border border-zinc-700 rounded-lg p-3 shadow-xl min-w-[180px] backdrop-blur-sm">
        <p className="text-zinc-400 text-xs font-mono mb-2">{label}</p>
        <div className="flex items-baseline gap-2 mb-1">
          <span className="text-white font-display font-bold text-xl">{value.toFixed(dataKey === 'rpm' ? 0 : 2)}</span>
          <span className="text-zinc-500 text-sm">{unit}</span>
        </div>
        <p className={`text-xs font-medium ${statusClass}`}>{statusLabel}</p>
      </div>
    );
  };

  return (
    <div className="w-full h-full" ref={chartRef}>
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={displayData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
          <CartesianGrid
            strokeDasharray="4 4"
            stroke="#27272a"
            vertical={false}
            horizontal={true}
          />
          <XAxis
            dataKey="time"
            tick={{ fill: '#71717a', fontSize: 10, fontFamily: 'JetBrains Mono' }}
            axisLine={false}
            tickLine={false}
            interval="preserveStartEnd"
            dy={8}
          />
          <YAxis
            tick={{ fill: '#71717a', fontSize: 10, fontFamily: 'JetBrains Mono' }}
            axisLine={false}
            tickLine={false}
            tickMargin={16}
            tickFormatter={(value) => value.toFixed(dataKey === 'rpm' ? 0 : 1)}
            width={50}
          />
          <Tooltip content={customTooltip} />
          <Legend
            wrapperStyle={{ paddingTop: 10 }}
            formatter={() => label}
            iconType="line"
          />
          <Line
            type="monotone"
            dataKey={dataKey as string}
            stroke={strokeColor}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 6, strokeWidth: 2, stroke: strokeColor, fill: '#0a0a0b' }}
            isAnimationActive={false}
          />
          {thresholds?.warning && (
            <Line
              type="monotone"
              dataKey="warningLine"
              stroke="#f59e0b"
              strokeWidth={1}
              strokeDasharray="4 4"
              dot={false}
              data={displayData.map(() => ({ warningLine: thresholds.warning }))}
              isAnimationActive={false}
            />
          )}
          {thresholds?.critical && (
            <Line
              type="monotone"
              dataKey="criticalLine"
              stroke="#ef4444"
              strokeWidth={1}
              strokeDasharray="4 4"
              dot={false}
              data={displayData.map(() => ({ criticalLine: thresholds.critical }))}
              isAnimationActive={false}
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function VibrationChart({ data, thresholds, height }: { data: TelemetryReading[]; thresholds?: { warning?: number; critical?: number }; height?: number }) {
  return (
    <TelemetryChart
      data={data}
      dataKey="vibration"
      label="Vibration"
      unit="mm/s"
      color={COLORS.vibration.color}
      strokeColor={COLORS.vibration.stroke}
      thresholds={thresholds}
      height={height}
    />
  );
}

export function TemperatureChart({ data, thresholds, height }: { data: TelemetryReading[]; thresholds?: { warning?: number; critical?: number }; height?: number }) {
  return (
    <TelemetryChart
      data={data}
      dataKey="temperature"
      label="Temperature"
      unit="°C"
      color={COLORS.temperature.color}
      strokeColor={COLORS.temperature.stroke}
      thresholds={thresholds}
      height={height}
    />
  );
}

export function RPMChart({ data, thresholds, height }: { data: TelemetryReading[]; thresholds?: { warning_low?: number; warning_high?: number; critical_low?: number; critical_high?: number }; height?: number }) {
  return (
    <TelemetryChart
      data={data}
      dataKey="rpm"
      label="Shaft Speed"
      unit="RPM"
      color={COLORS.rpm.color}
      strokeColor={COLORS.rpm.stroke}
      thresholds={{
        warning: thresholds?.warning_high,
        critical: thresholds?.critical_high,
      }}
      height={height}
    />
  );
}

export function CurrentChart({ data, thresholds, height }: { data: TelemetryReading[]; thresholds?: { warning?: number; critical?: number }; height?: number }) {
  return (
    <TelemetryChart
      data={data}
      dataKey="current"
      label="Phase Current"
      unit="A"
      color={COLORS.current.color}
      strokeColor={COLORS.current.stroke}
      thresholds={thresholds}
      height={height}
    />
  );
}