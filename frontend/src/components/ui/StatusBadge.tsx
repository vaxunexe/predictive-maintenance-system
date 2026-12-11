import type { ReactNode } from 'react';

export interface StatusBadgeProps {
  status: 'healthy' | 'warning' | 'critical';
  label: string;
  icon?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  showDot?: boolean;
}

export function StatusBadge({
  status,
  label,
  icon,
  size = 'md',
  showDot = true,
}: StatusBadgeProps) {
  const sizeClasses = {
    sm: 'px-2.5 py-1 text-[0.625rem] gap-1',
    md: 'px-3 py-1.5 text-[0.75rem] gap-1.5',
    lg: 'px-4 py-2 text-[0.8125rem] gap-2',
  };

  const statusClasses = {
    healthy: 'status-pill healthy',
    warning: 'status-pill warning',
    critical: 'status-pill critical',
  };

  const statusIcons = {
    healthy: (
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
    warning: (
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
      </svg>
    ),
    critical: (
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
      </svg>
    ),
  };

  return (
    <span className={`${statusClasses[status]} ${sizeClasses[size]}`}>
      {(showDot || icon) && <span className="flex-shrink-0" aria-hidden="true">{icon || statusIcons[status]}</span>}
      <span className="font-medium">{label}</span>
    </span>
  );
}