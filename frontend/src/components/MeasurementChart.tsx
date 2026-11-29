import React, { useState } from 'react';
import type { MeasurementChartPoint } from '../types/api';

interface MeasurementChartProps {
  data: MeasurementChartPoint[];
  metricLabel: string;
  unit: string;
  loading?: boolean;
}

export const MeasurementChart: React.FC<MeasurementChartProps> = ({
  data,
  metricLabel,
  unit,
  loading = false,
}) => {
  const [hoveredPoint, setHoveredPoint] = useState<{
    point: MeasurementChartPoint;
    x: number;
    y: number;
  } | null>(null);

  if (loading) {
    return (
      <div className="flex h-72 items-center justify-center rounded-xl border border-slate-800 bg-slate-900/60 p-6">
        <div className="flex items-center space-x-3 text-cyan-400">
          <svg className="h-6 w-6 animate-spin text-cyan-400" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path>
          </svg>
          <span className="text-sm font-medium text-slate-300">Ładowanie danych telemetrycznych...</span>
        </div>
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="flex h-72 flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-slate-900/40 p-6 text-center">
        <svg className="h-12 w-12 text-slate-600 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
        </svg>
        <span className="text-sm font-medium text-slate-400">Brak punktów pomiarowych dla wybranego zakresu</span>
        <span className="text-xs text-slate-500 mt-1">Wyślij nowy pomiar z formularza poniżej, aby wygenerować wykres.</span>
      </div>
    );
  }

  const values = data.map((d) => d.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const valueSpan = maxVal === minVal ? 1 : maxVal - minVal;

  const width = 800;
  const height = 300;
  const paddingLeft = 60;
  const paddingRight = 30;
  const paddingTop = 25;
  const paddingBottom = 40;

  const chartWidth = width - paddingLeft - paddingRight;
  const chartHeight = height - paddingTop - paddingBottom;

  const getX = (index: number) => {
    if (data.length <= 1) return paddingLeft + chartWidth / 2;
    return paddingLeft + (index / (data.length - 1)) * chartWidth;
  };

  const getY = (val: number) => {
    const normalized = (val - minVal) / valueSpan;
    return height - paddingBottom - normalized * chartHeight;
  };

  const points = data.map((d, i) => ({
    x: getX(i),
    y: getY(d.value),
    point: d,
  }));

  const linePath = points.reduce((acc, curr, idx) => {
    return `${acc} ${idx === 0 ? 'M' : 'L'} ${curr.x.toFixed(2)} ${curr.y.toFixed(2)}`;
  }, '');

  const areaPath = points.length > 0
    ? `${linePath} L ${points[points.length - 1].x.toFixed(2)} ${(height - paddingBottom).toFixed(2)} L ${points[0].x.toFixed(2)} ${(height - paddingBottom).toFixed(2)} Z`
    : '';

  const yTicksCount = 4;
  const yTicks = Array.from({ length: yTicksCount + 1 }).map((_, i) => {
    const fraction = i / yTicksCount;
    const val = minVal + fraction * valueSpan;
    const y = height - paddingBottom - fraction * chartHeight;
    return { val, y };
  });

  const stepX = Math.max(1, Math.floor(data.length / 5));
  const xTicksIndices: number[] = [];
  for (let i = 0; i < data.length; i += stepX) {
    xTicksIndices.push(i);
  }
  if (!xTicksIndices.includes(data.length - 1) && data.length > 1) {
    xTicksIndices.push(data.length - 1);
  }

  const formatTime = (ts: string) => {
    const date = new Date(ts);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  const formatDate = (ts: string) => {
    const date = new Date(ts);
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  return (
    <div className="relative rounded-xl border border-slate-800 bg-slate-900/90 p-5 shadow-xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
        <div className="flex items-center space-x-2">
          <div className="h-3 w-3 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)]"></div>
          <span className="font-semibold text-slate-100">
            {metricLabel} ({unit})
          </span>
          <span className="text-xs text-slate-400">
            {data.length} {data.length === 1 ? 'punkt' : 'punktów'}
          </span>
        </div>
        <div className="flex items-center space-x-4 text-xs font-mono">
          <span className="text-slate-400">
            Min: <span className="text-emerald-400 font-semibold">{minVal.toFixed(1)} {unit}</span>
          </span>
          <span className="text-slate-400">
            Śr: <span className="text-cyan-400 font-semibold">{(values.reduce((a, b) => a + b, 0) / values.length).toFixed(1)} {unit}</span>
          </span>
          <span className="text-slate-400">
            Max: <span className="text-rose-400 font-semibold">{maxVal.toFixed(1)} {unit}</span>
          </span>
        </div>
      </div>

      <div className="relative w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full select-none"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.45" />
              <stop offset="80%" stopColor="#06b6d4" stopOpacity="0.05" />
              <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.0" />
            </linearGradient>
            <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>

          {yTicks.map((tick, i) => (
            <g key={`y-${i}`}>
              <line
                x1={paddingLeft}
                y1={tick.y}
                x2={width - paddingRight}
                y2={tick.y}
                stroke="#1e293b"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
              <text
                x={paddingLeft - 8}
                y={tick.y + 4}
                textAnchor="end"
                className="fill-slate-500 font-mono text-[10px]"
              >
                {tick.val.toFixed(1)}
              </text>
            </g>
          ))}

          {xTicksIndices.map((idx) => {
            const p = points[idx];
            if (!p) return null;
            return (
              <g key={`x-${idx}`}>
                <line
                  x1={p.x}
                  y1={height - paddingBottom}
                  x2={p.x}
                  y2={height - paddingBottom + 5}
                  stroke="#334155"
                  strokeWidth="1"
                />
                <text
                  x={p.x}
                  y={height - paddingBottom + 18}
                  textAnchor="middle"
                  className="fill-slate-400 font-mono text-[10px]"
                >
                  {formatTime(p.point.timestamp)}
                </text>
              </g>
            );
          })}

          <path d={areaPath} fill="url(#chartGradient)" />

          <path
            d={linePath}
            fill="none"
            stroke="#22d3ee"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            filter="url(#glow)"
          />

          {points.map((p, idx) => (
            <circle
              key={`pt-${idx}`}
              cx={p.x}
              cy={p.y}
              r={hoveredPoint?.point === p.point ? 6 : 3.5}
              className="cursor-pointer transition-all duration-150"
              fill={hoveredPoint?.point === p.point ? '#38bdf8' : '#0891b2'}
              stroke="#0f172a"
              strokeWidth="2"
              onMouseEnter={() => setHoveredPoint(p)}
              onMouseLeave={() => setHoveredPoint(null)}
            />
          ))}
        </svg>

        {hoveredPoint && (
          <div
            className="pointer-events-none absolute z-20 rounded-lg border border-cyan-500/40 bg-slate-950/95 p-2.5 shadow-2xl backdrop-blur"
            style={{
              left: `${(hoveredPoint.x / width) * 100}%`,
              top: `${(hoveredPoint.y / height) * 100}%`,
              transform: 'translate(-50%, -120%)',
            }}
          >
            <div className="flex items-center space-x-2 text-xs font-semibold text-cyan-300">
              <span>{metricLabel}:</span>
              <span className="text-white">
                {hoveredPoint.point.value} {unit}
              </span>
            </div>
            <div className="mt-1 flex flex-col text-[10px] text-slate-400 font-mono">
              <span>Godzina: {formatTime(hoveredPoint.point.timestamp)}</span>
              <span>Data: {formatDate(hoveredPoint.point.timestamp)}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};