'use client';

import { useEffect, useRef } from 'react';

interface RiskMeterProps {
  risk: number;
  anomalyScore: number;
  size?: number;
  strokeWidth?: number;
}

export function RiskMeter({ risk, anomalyScore, size = 200, strokeWidth = 14 }: RiskMeterProps) {
  const circleRef = useRef<SVGCircleElement>(null);

  useEffect(() => {
    if (!circleRef.current) return;

    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (risk / 100) * circumference;

    circleRef.current.style.strokeDashoffset = `${offset}`;

    // Update color based on risk level
    let strokeColor = '#22c55e';
    if (risk >= 65) strokeColor = '#ef4444';
    else if (risk >= 30) strokeColor = '#f59e0b';

    circleRef.current.style.stroke = strokeColor;
  }, [risk, size, strokeWidth]);

  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  // Determine glow intensity
  const glowFilter = risk >= 65 ? 'drop-shadow(0 0 8px #ef4444) drop-shadow(0 0 16px #ef4444)' :
                     risk >= 30 ? 'drop-shadow(0 0 6px #f59e0b) drop-shadow(0 0 12px #f59e0b)' :
                     'drop-shadow(0 0 4px #22c55e) drop-shadow(0 0 8px #22c55e)';

  return (
    <div className="relative flex items-center justify-center">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="transform -rotate-90">
        <defs>
          <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#22c55e" />
            <stop offset="50%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#ef4444" />
          </linearGradient>
        </defs>

        {/* Background track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#27272a"
          strokeWidth={strokeWidth}
        />

        {/* Progress ring */}
        <circle
          ref={circleRef}
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#gradient)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference}
          style={{
            transition: 'stroke-dashoffset 0.8s cubic-bezier(0.4, 0, 0.2, 1), stroke 0.5s ease',
            filter: glowFilter,
          }}
        />

        {/* Center dot for critical */}
        {risk >= 80 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius - strokeWidth - 4}
            fill="none"
            stroke="#ef4444"
            strokeWidth={1}
            strokeDasharray="4 8"
            className="animate-pulse-slow"
            opacity="0.4"
          />
        )}
      </svg>

      {/* Center content */}
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <div className="font-display font-bold" style={{ fontSize: `${size * 0.18}px` }}>
          <span className="font-mono">{risk.toFixed(1)}</span><span className="text-zinc-500 ml-1" style={{ fontSize: `${size * 0.06}px` }}>%</span>
        </div>
        <div className="flex items-center gap-1.5 mt-1">
          <span
            className={`font-mono text-[0.625rem] font-medium px-2 py-0.5 rounded-full ${
              risk >= 65
                ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                : risk >= 30
                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
            }`}
          >
            {risk >= 65 ? 'IMMINENT RISK' : risk >= 30 ? 'ELEVATED RISK' : 'NOMINAL'}
          </span>
        </div>
        <div className="mt-3 text-[0.625rem] text-zinc-500 font-mono">
          ISO Score: {anomalyScore.toFixed(3)}
        </div>
      </div>

      {/* Risk scale legend */}
      <div className="absolute bottom-[-40px] left-1/2 -translate-x-1/2 flex justify-between w-full px-4 text-[0.5625rem] text-zinc-600 font-mono">
        <span>0% SAFE</span>
        <span>50% WARNING</span>
        <span>100% IMMINENT</span>
      </div>
    </div>
  );
}

export function CompactRiskMeter({ risk }: { risk: number }) {
  const size = 80;
  const strokeWidth = 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (risk / 100) * circumference;

  let strokeColor = '#22c55e';
  if (risk >= 65) strokeColor = '#ef4444';
  else if (risk >= 30) strokeColor = '#f59e0b';

  const glowFilter = risk >= 65 ? 'drop-shadow(0 0 4px #ef4444)' :
                     risk >= 30 ? 'drop-shadow(0 0 4px #f59e0b)' :
                     'drop-shadow(0 0 4px #22c55e)';

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="transform -rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#27272a"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{
            transition: 'stroke-dashoffset 0.5s ease, stroke 0.3s ease',
            filter: glowFilter,
          }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="font-display font-bold font-mono text-[0.875rem]">{risk.toFixed(0)}%</span>
      </div>
    </div>
  );
}