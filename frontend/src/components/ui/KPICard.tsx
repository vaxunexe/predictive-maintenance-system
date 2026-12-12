import type { ReactNode } from 'react';
import { StatusBadge } from './StatusBadge';

export interface KPICardProps {
  title: string;
  value: string | number;
  unit?: string;
  status: 'healthy' | 'warning' | 'critical';
  statusLabel: string;
  limit?: string;
  trend?: { value: number; label: string };
  icon?: ReactNode;
  className?: string;
}

export function KPICard({
  title,
  value,
  unit,
  status,
  statusLabel,
  limit,
  trend,
  icon,
  className = '',
}: KPICardProps) {
  return (
    <div
      className={`glass-card relative overflow-hidden p-5 pl-6 pr-5 transition-all duration-300 ${
        status === 'warning' ? 'border-amber-500/30' : status === 'critical' ? 'border-red-500/30' : 'border-emerald-500/30'
      } ${className}`}
      data-status={status}
    >
      <div className="absolute inset-0 opacity-0 transition-opacity duration-300" style={{
        background: status === 'healthy'
          ? 'linear-gradient(135deg, rgba(34, 197, 94, 0.08) 0%, transparent 60%)'
          : status === 'warning'
          ? 'linear-gradient(135deg, rgba(245, 158, 11, 0.08) 0%, transparent 60%)'
          : 'linear-gradient(135deg, rgba(239, 68, 68, 0.08) 0%, transparent 60%)'
      }} />
      <div className="relative z-10 flex flex-col h-full pr-6">
        <div className="flex items-start justify-between gap-3 mb-4 pr-4">
          <div className="flex-1 min-w-0">
            <p className="metric-label text-white">{title}</p>
            {limit && <p className="text-[0.625rem] text-zinc-500 mt-0.5 font-mono">{limit}</p>}
          </div>
          {icon && <div className="shrink-0 text-zinc-500/50 -mr-2 -mt-1">{icon}</div>}
        </div>

        <div className="flex-1 flex flex-col justify-between pl-1">
          <div className="flex items-baseline gap-2 pl-1">
            <span className="kpi-value font-mono font-display">{value}</span>
            {unit && <span className="text-zinc-500 text-sm self-end mb-1">{unit}</span>}
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-zinc-800">
            <StatusBadge status={status} label={statusLabel} size="sm" />
            {trend && (
              <div
                className={`flex items-center gap-1 text-[0.6875rem] font-medium font-mono ${
                  trend.value >= 0 ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                <span className="flex items-center gap-0.5">
                  {trend.value >= 0 ? (
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 10l7-7m0 0l7 7m-7-7v18" />
                    </svg>
                  ) : (
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 14l-7 7m0 0l-7-7m7 7V4" />
                    </svg>
                  )}
                  {Math.abs(trend.value).toFixed(1)}%
                </span>
                <span className="text-zinc-500">{trend.label}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}