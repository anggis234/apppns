import { useState } from 'react';

export interface PieSlice {
  id: string;
  label: string;
  value: number;
  color?: string;
}

interface PieChartProps {
  slices: PieSlice[];
  totalLabel: string;
  formatValue?: (value: number) => string;
  emptyMessage?: string;
}

const DEFAULT_COLORS = [
  '#2563EB', // blue-600
  '#10B981', // emerald-500
  '#F59E0B', // amber-500
  '#8B5CF6', // violet-500
  '#EC4899', // pink-500
  '#06B6D4', // cyan-500
  '#F97316', // orange-500
  '#64748B', // slate-500
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startAngle: number,
  endAngle: number
) {
  const outerStart = polarToCartesian(cx, cy, outerR, endAngle);
  const outerEnd = polarToCartesian(cx, cy, outerR, startAngle);
  const innerStart = polarToCartesian(cx, cy, innerR, endAngle);
  const innerEnd = polarToCartesian(cx, cy, innerR, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';

  return [
    `M ${outerStart.x} ${outerStart.y}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 0 ${outerEnd.x} ${outerEnd.y}`,
    `L ${innerEnd.x} ${innerEnd.y}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 1 ${innerStart.x} ${innerStart.y}`,
    'Z',
  ].join(' ');
}

export function PieChart({
  slices,
  totalLabel,
  formatValue = (v) => v.toLocaleString('id-ID'),
  emptyMessage = 'Belum ada data untuk filter ini.',
}: PieChartProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const nonZeroSlices = slices.filter((s) => s.value > 0);
  const total = nonZeroSlices.reduce((sum, s) => sum + s.value, 0);

  if (nonZeroSlices.length === 0 || total === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center">
        <div className="flex h-36 w-36 items-center justify-center rounded-full border-8 border-dashed border-slate-200 text-xs font-semibold text-slate-400">
          0 Data
        </div>
        <p className="mt-4 text-sm text-slate-500">{emptyMessage}</p>
      </div>
    );
  }

  let currentAngle = 0;
  const computed = nonZeroSlices.map((slice, idx) => {
    const pct = (slice.value / total) * 100;
    const sweep = (slice.value / total) * 360;
    const startAngle = currentAngle;
    const endAngle = currentAngle + sweep;
    currentAngle = endAngle;
    return {
      ...slice,
      color: slice.color || DEFAULT_COLORS[idx % DEFAULT_COLORS.length],
      pct,
      startAngle,
      endAngle,
    };
  });

  const activeSlice = computed.find((s) => s.id === hoveredId);

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
      {/* Donut / Pie SVG */}
      <div className="relative h-52 w-52 shrink-0">
        <svg viewBox="0 0 200 200" className="h-full w-full">
          {computed.length === 1 ? (
            <circle
              cx={100}
              cy={100}
              r={72}
              fill="none"
              stroke={computed[0].color}
              strokeWidth={36}
              onMouseEnter={() => setHoveredId(computed[0].id)}
              onMouseLeave={() => setHoveredId(null)}
              className="cursor-pointer transition-opacity"
            />
          ) : (
            computed.map((slice) => {
              const isHovered = hoveredId === slice.id;
              return (
                <path
                  key={slice.id}
                  d={describeArc(
                    100,
                    100,
                    isHovered ? 92 : 88,
                    52,
                    slice.startAngle,
                    slice.endAngle
                  )}
                  fill={slice.color}
                  stroke="#FFFFFF"
                  strokeWidth={2}
                  onMouseEnter={() => setHoveredId(slice.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  className="cursor-pointer transition-all duration-150"
                  opacity={hoveredId && !isHovered ? 0.55 : 1}
                />
              );
            })
          )}
        </svg>

        {/* Center Summary */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          <span className="line-clamp-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            {activeSlice ? activeSlice.label : totalLabel}
          </span>
          <span className="mt-0.5 text-sm font-extrabold text-slate-900">
            {activeSlice ? formatValue(activeSlice.value) : formatValue(total)}
          </span>
          {activeSlice && (
            <span className="text-[11px] font-bold text-blue-600">
              {activeSlice.pct.toFixed(1)}%
            </span>
          )}
        </div>
      </div>

      {/* Legend */}
      <div className="w-full flex-1 space-y-2 max-h-56 overflow-y-auto pr-1">
        {computed.map((slice) => {
          const isHovered = hoveredId === slice.id;
          return (
            <div
              key={slice.id}
              onMouseEnter={() => setHoveredId(slice.id)}
              onMouseLeave={() => setHoveredId(null)}
              className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-xs transition cursor-pointer ${
                isHovered ? 'bg-slate-100' : 'hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="h-3 w-3 shrink-0 rounded-full"
                  style={{ backgroundColor: slice.color }}
                />
                <span className="truncate font-semibold text-slate-700">{slice.label}</span>
              </div>
              <div className="shrink-0 text-right">
                <span className="font-bold text-slate-900">{formatValue(slice.value)}</span>
                <span className="ml-1.5 text-slate-400">({slice.pct.toFixed(1)}%)</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

