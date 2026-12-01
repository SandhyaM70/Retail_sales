import React, { useMemo, useState } from 'react';
import { CurrencyInfo, WeeklyTrendPoint } from '../../types/retail';
import { useContainerWidth } from '../../hooks/useContainerWidth';
import { formatCompactMonetary, formatMonetary, formatNumber, formatPercent } from '../../utils/formatters';

interface WeeklySalesTrendChartProps {
  data: WeeklyTrendPoint[];
  currency: CurrencyInfo;
  selectedWeeks: string[];
  onToggleWeek: (week: string) => void;
}

type TrendMode = 'sales' | 'rates';

export function WeeklySalesTrendChart({
  data,
  currency,
  selectedWeeks,
  onToggleWeek,
}: WeeklySalesTrendChartProps) {
  const { ref, width } = useContainerWidth(720);
  const [mode, setMode] = useState<TrendMode>('sales');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const height = 290;
  const pad = { top: 20, right: 20, bottom: 42, left: 66 };
  const chartW = Math.max(220, width - pad.left - pad.right);
  const chartH = height - pad.top - pad.bottom;

  const { maxVal, yTicks } = useMemo(() => {
    if (data.length === 0) return { maxVal: 100, yTicks: [0, 25, 50, 75, 100] };

    let rawMax = 0;
    if (mode === 'sales') {
      for (const d of data) {
        rawMax = Math.max(rawMax, d.netSales, d.salesTarget);
      }
    } else {
      for (const d of data) {
        rawMax = Math.max(rawMax, d.returnRatePct ?? 0, d.discountRatePct ?? 0);
      }
    }
    if (rawMax <= 0) rawMax = mode === 'sales' ? 1000 : 10;
    const niceMax = rawMax * 1.12;
    const steps = 4;
    const ticks = Array.from({ length: steps + 1 }, (_, i) => (niceMax / steps) * i);
    return { maxVal: niceMax, yTicks: ticks };
  }, [data, mode]);

  const { steepestGain, steepestDrop } = useMemo(() => {
    let gain: WeeklyTrendPoint | null = null;
    let drop: WeeklyTrendPoint | null = null;
    for (const d of data) {
      if (d.wowChangePct === null) continue;
      if (d.wowChangePct > 0 && (!gain || d.wowChangePct > (gain.wowChangePct ?? 0))) {
        gain = d;
      }
      if (d.wowChangePct < 0 && (!drop || d.wowChangePct < (drop.wowChangePct ?? 0))) {
        drop = d;
      }
    }
    return { steepestGain: gain, steepestDrop: drop };
  }, [data]);

  const xForIndex = (idx: number) => {
    if (data.length <= 1) return pad.left + chartW / 2;
    return pad.left + (idx / (data.length - 1)) * chartW;
  };

  const yForValue = (val: number) => {
    const ratio = Math.max(0, Math.min(1, val / maxVal));
    return pad.top + chartH - ratio * chartH;
  };

  const buildPath = (values: number[]) => {
    if (values.length === 0) return '';
    return values
      .map((v, i) => `${i === 0 ? 'M' : 'L'} ${xForIndex(i).toFixed(1)} ${yForValue(v).toFixed(1)}`)
      .join(' ');
  };

  const buildAreaPath = (values: number[]) => {
    if (values.length === 0) return '';
    const line = buildPath(values);
    const lastX = xForIndex(values.length - 1).toFixed(1);
    const firstX = xForIndex(0).toFixed(1);
    const bottomY = (pad.top + chartH).toFixed(1);
    return `${line} L ${lastX} ${bottomY} L ${firstX} ${bottomY} Z`;
  };

  const primarySeries =
    mode === 'sales'
      ? data.map((d) => d.netSales)
      : data.map((d) => d.returnRatePct ?? 0);

  const secondarySeries =
    mode === 'sales'
      ? data.map((d) => d.salesTarget)
      : data.map((d) => d.discountRatePct ?? 0);

  const hasTarget = mode === 'sales' && data.some((d) => d.salesTarget > 0);
  const labelStep = Math.max(1, Math.ceil(data.length / Math.max(4, Math.floor(chartW / 90))));
  const hoveredPoint = hoveredIdx !== null ? data[hoveredIdx] : null;
  const hoveredX = hoveredIdx !== null ? xForIndex(hoveredIdx) : 0;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">Weekly Sales Trend</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {mode === 'sales'
              ? 'Chronological weekly net sales vs. target · Click any point to filter by week'
              : 'Weekly return rate and discount rate (%) progression'}
          </p>
        </div>

        <div className="flex items-center gap-4 flex-wrap">
          {mode === 'sales' && (steepestGain || steepestDrop) && (
            <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
              {steepestGain && (
                <span className="text-teal-700">
                  Peak gain: {steepestGain.week} (+{steepestGain.wowChangePct?.toFixed(1)}%)
                </span>
              )}
              {steepestDrop && (
                <span className="text-red-700">
                  Steepest drop: {steepestDrop.week} ({steepestDrop.wowChangePct?.toFixed(1)}%)
                </span>
              )}
            </div>
          )}

          <div className="flex items-center gap-3 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-[#0F294A] inline-block" />
              <span>{mode === 'sales' ? 'Net Sales' : 'Return Rate %'}</span>
            </span>
            {(mode === 'rates' || hasTarget) && (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`w-3 h-0.5 inline-block ${
                    mode === 'sales' ? 'border-t-2 border-dashed border-teal-600' : 'bg-teal-600'
                  }`}
                />
                <span>{mode === 'sales' ? 'Sales Target' : 'Discount Rate %'}</span>
              </span>
            )}
          </div>

          <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setMode('sales')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'sales'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sales vs Target
            </button>
            <button
              type="button"
              onClick={() => setMode('rates')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'rates'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Return & Discount %
            </button>
          </div>
        </div>
      </div>

      <div ref={ref} className="relative w-full">
        {data.length === 0 ? (
          <div className="h-[290px] flex items-center justify-center text-sm text-slate-400">
            No weekly data matches the active filters.
          </div>
        ) : (
          <svg
            width={width}
            height={height}
            className="overflow-visible select-none"
            onMouseLeave={() => setHoveredIdx(null)}
          >
            <defs>
              <linearGradient id="navySalesGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0F294A" stopOpacity="0.14" />
                <stop offset="100%" stopColor="#0F294A" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {yTicks.map((tick, idx) => {
              const y = yForValue(tick);
              return (
                <g key={idx}>
                  <line
                    x1={pad.left}
                    y1={y}
                    x2={pad.left + chartW}
                    y2={y}
                    stroke="#E2E8F0"
                    strokeWidth={1}
                  />
                  <text
                    x={pad.left - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-slate-500 text-[11px] font-mono tabular-nums"
                  >
                    {mode === 'sales' ? formatCompactMonetary(tick, currency) : `${tick.toFixed(1)}%`}
                  </text>
                </g>
              );
            })}

            {mode === 'sales' && data.length > 1 && (
              <path d={buildAreaPath(primarySeries)} fill="url(#navySalesGradient)" />
            )}

            {(mode === 'rates' || hasTarget) && data.length > 1 && (
              <path
                d={buildPath(secondarySeries)}
                fill="none"
                stroke="#0D9488"
                strokeWidth={2}
                strokeDasharray={mode === 'sales' ? '5 4' : undefined}
              />
            )}

            {data.length > 1 && (
              <path
                d={buildPath(primarySeries)}
                fill="none"
                stroke="#0F294A"
                strokeWidth={2.5}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}

            {hoveredIdx !== null && (
              <line
                x1={hoveredX}
                y1={pad.top}
                x2={hoveredX}
                y2={pad.top + chartH}
                stroke="#94A3B8"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
            )}

            {data.map((d, i) => {
              const cx = xForIndex(i);
              const cyPrimary = yForValue(primarySeries[i]);
              const cySecondary = yForValue(secondarySeries[i]);
              const isSelected = selectedWeeks.includes(d.week);
              const isHovered = hoveredIdx === i;
              const isDrop = mode === 'sales' && d.wowChangePct !== null && d.wowChangePct <= -8;
              const colW = data.length > 1 ? chartW / (data.length - 1) : chartW;

              return (
                <g key={d.week}>
                  {i % labelStep === 0 && (
                    <text
                      x={cx}
                      y={height - 14}
                      textAnchor="middle"
                      className={`text-[11px] font-mono tabular-nums ${
                        isSelected ? 'fill-[#0F294A] font-semibold' : 'fill-slate-500'
                      }`}
                    >
                      {d.week}
                    </text>
                  )}

                  {(mode === 'rates' || hasTarget) && (isHovered || data.length <= 20) && (
                    <circle
                      cx={cx}
                      cy={cySecondary}
                      r={isHovered ? 4 : 2.5}
                      fill="#FFFFFF"
                      stroke="#0D9488"
                      strokeWidth={2}
                    />
                  )}

                  <circle
                    cx={cx}
                    cy={cyPrimary}
                    r={isHovered || isSelected ? 5 : isDrop || data.length <= 24 ? 3 : 0}
                    fill={isSelected ? '#0F294A' : isDrop ? '#DC2626' : '#FFFFFF'}
                    stroke={isDrop ? '#DC2626' : '#0F294A'}
                    strokeWidth={2}
                  />

                  <rect
                    x={cx - colW / 2}
                    y={pad.top}
                    width={Math.max(12, colW)}
                    height={chartH}
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(i)}
                    onClick={() => onToggleWeek(d.week)}
                  />
                </g>
              );
            })}
          </svg>
        )}

        {hoveredPoint && (
          <div
            className="pointer-events-none absolute top-2 z-20 w-60 rounded-lg border border-slate-200 bg-white/95 backdrop-blur-xs p-3 shadow-md text-xs"
            style={{
              left: hoveredX > width * 0.62 ? Math.max(8, hoveredX - 250) : Math.min(width - 248, hoveredX + 12),
            }}
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="font-semibold text-slate-900 font-mono">{hoveredPoint.week}</span>
              {hoveredPoint.wowChangePct !== null && (
                <span
                  className={`font-mono font-semibold ${
                    hoveredPoint.wowChangePct >= 0 ? 'text-teal-700' : 'text-red-700'
                  }`}
                >
                  {hoveredPoint.wowChangePct >= 0 ? '+' : ''}
                  {hoveredPoint.wowChangePct.toFixed(1)}% WoW
                </span>
              )}
            </div>
            <div className="space-y-1 tabular-nums">
              <div className="flex justify-between">
                <span className="text-slate-500">Net Sales</span>
                <span className="font-mono font-medium text-slate-900">
                  {formatMonetary(hoveredPoint.netSales, currency)}
                </span>
              </div>
              {hoveredPoint.salesTarget > 0 && (
                <>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Sales Target</span>
                    <span className="font-mono text-slate-700">
                      {formatMonetary(hoveredPoint.salesTarget, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Achievement</span>
                    <span
                      className={`font-mono font-medium ${
                        (hoveredPoint.achievementPct ?? 0) >= 100 ? 'text-teal-700' : 'text-red-700'
                      }`}
                    >
                      {formatPercent(hoveredPoint.achievementPct, 1)}
                    </span>
                  </div>
                </>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500">Return Rate</span>
                <span className="font-mono text-slate-700">{formatPercent(hoveredPoint.returnRatePct, 2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Discount Rate</span>
                <span className="font-mono text-slate-700">{formatPercent(hoveredPoint.discountRatePct, 2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Transactions</span>
                <span className="font-mono text-slate-700">{formatNumber(hoveredPoint.transactions)}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
