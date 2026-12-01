import React, { useMemo, useState } from 'react';
import { CurrencyInfo, RegionPerformance } from '../../types/retail';
import { useContainerWidth } from '../../hooks/useContainerWidth';
import { formatCompactMonetary, formatMonetary, formatPercent } from '../../utils/formatters';

interface SalesByRegionChartProps {
  data: RegionPerformance[];
  currency: CurrencyInfo;
  selectedRegions: string[];
  onToggleRegion: (region: string) => void;
}

export function SalesByRegionChart({
  data,
  currency,
  selectedRegions,
  onToggleRegion,
}: SalesByRegionChartProps) {
  const { ref, width } = useContainerWidth(520);
  const [hoveredRegion, setHoveredRegion] = useState<string | null>(null);

  const height = 290;
  const pad = { top: 26, right: 16, bottom: 44, left: 64 };
  const chartW = Math.max(200, width - pad.left - pad.right);
  const chartH = height - pad.top - pad.bottom;

  const { maxVal, yTicks } = useMemo(() => {
    let rawMax = 0;
    for (const d of data) {
      rawMax = Math.max(rawMax, d.netSales, d.salesTarget);
    }
    if (rawMax <= 0) rawMax = 1000;
    const niceMax = rawMax * 1.15;
    const steps = 4;
    const ticks = Array.from({ length: steps + 1 }, (_, i) => (niceMax / steps) * i);
    return { maxVal: niceMax, yTicks: ticks };
  }, [data]);

  const yForValue = (val: number) => {
    const ratio = Math.max(0, Math.min(1, val / maxVal));
    return pad.top + chartH - ratio * chartH;
  };

  const hasTargets = data.some((d) => d.salesTarget > 0);
  const hoveredItem = data.find((d) => d.region === hoveredRegion) ?? null;
  const hoveredIdx = data.findIndex((d) => d.region === hoveredRegion);

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">Sales by Region</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Net sales vs. target across regions · Click a region to filter
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-600 shrink-0">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#0F294A] inline-block" />
            <span>Net Sales</span>
          </span>
          {hasTargets && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-teal-600/40 inline-block" />
              <span>Sales Target</span>
            </span>
          )}
        </div>
      </div>

      <div ref={ref} className="relative w-full">
        {data.length === 0 ? (
          <div className="h-[290px] flex items-center justify-center text-sm text-slate-400">
            No regional data matches the active filters.
          </div>
        ) : (
          <svg
            width={width}
            height={height}
            className="overflow-visible select-none"
            onMouseLeave={() => setHoveredRegion(null)}
          >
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
                    {formatCompactMonetary(tick, currency)}
                  </text>
                </g>
              );
            })}

            {data.map((d, idx) => {
              const groupW = chartW / data.length;
              const centerX = pad.left + idx * groupW + groupW / 2;
              const barW = Math.min(34, Math.max(12, groupW * (hasTargets ? 0.3 : 0.48)));
              const gap = hasTargets ? 4 : 0;

              const salesY = yForValue(d.netSales);
              const salesH = pad.top + chartH - salesY;
              const targetY = yForValue(d.salesTarget);
              const targetH = pad.top + chartH - targetY;

              const isSelected = selectedRegions.includes(d.region);
              const dimmed = selectedRegions.length > 0 && !isSelected;
              const isHovered = hoveredRegion === d.region;

              return (
                <g
                  key={d.region}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredRegion(d.region)}
                  onClick={() => onToggleRegion(d.region)}
                >
                  {isHovered && (
                    <rect
                      x={pad.left + idx * groupW + 2}
                      y={pad.top}
                      width={Math.max(0, groupW - 4)}
                      height={chartH}
                      rx={6}
                      fill="#F1F5F9"
                    />
                  )}

                  <rect
                    x={hasTargets ? centerX - barW - gap / 2 : centerX - barW / 2}
                    y={salesY}
                    width={barW}
                    height={Math.max(1, salesH)}
                    rx={3}
                    fill={isSelected ? '#1E3A8A' : '#0F294A'}
                    opacity={dimmed ? 0.35 : 1}
                  />

                  {hasTargets && (
                    <rect
                      x={centerX + gap / 2}
                      y={targetY}
                      width={barW}
                      height={Math.max(1, targetH)}
                      rx={3}
                      fill="#0D9488"
                      fillOpacity={0.35}
                      opacity={dimmed ? 0.35 : 1}
                    />
                  )}

                  {d.achievementPct !== null && (
                    <text
                      x={centerX}
                      y={Math.min(salesY, targetY) - 6}
                      textAnchor="middle"
                      className={`text-[10px] font-mono tabular-nums font-medium ${
                        d.achievementPct >= 100
                          ? 'fill-teal-700'
                          : d.achievementPct >= 90
                            ? 'fill-amber-700'
                            : 'fill-red-700'
                      }`}
                    >
                      {d.achievementPct.toFixed(1)}%
                    </text>
                  )}

                  <text
                    x={centerX}
                    y={height - 20}
                    textAnchor="middle"
                    className={`text-[11px] ${
                      isSelected ? 'fill-[#0F294A] font-semibold' : 'fill-slate-700'
                    }`}
                  >
                    {d.region.length > 13 ? `${d.region.slice(0, 12)}…` : d.region}
                  </text>
                  <text
                    x={centerX}
                    y={height - 6}
                    textAnchor="middle"
                    className="fill-slate-400 text-[10px] tabular-nums"
                  >
                    {d.storeCount} {d.storeCount === 1 ? 'store' : 'stores'}
                  </text>
                </g>
              );
            })}
          </svg>
        )}

        {hoveredItem && hoveredIdx >= 0 && (
          <div
            className="pointer-events-none absolute top-2 z-20 w-56 rounded-lg border border-slate-200 bg-white/95 backdrop-blur-xs p-3 shadow-md text-xs"
            style={{
              left:
                hoveredIdx >= data.length / 2
                  ? Math.max(8, pad.left + (hoveredIdx * chartW) / data.length - 180)
                  : Math.min(width - 232, pad.left + ((hoveredIdx + 1) * chartW) / data.length + 8),
            }}
          >
            <p className="font-semibold text-slate-900 mb-1.5">{hoveredItem.region}</p>
            <div className="space-y-1 tabular-nums">
              <div className="flex justify-between">
                <span className="text-slate-500">Net Sales</span>
                <span className="font-mono font-medium text-slate-900">
                  {formatMonetary(hoveredItem.netSales, currency)}
                </span>
              </div>
              {hoveredItem.salesTarget > 0 && (
                <>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Sales Target</span>
                    <span className="font-mono text-slate-700">
                      {formatMonetary(hoveredItem.salesTarget, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Achievement</span>
                    <span
                      className={`font-mono font-medium ${
                        (hoveredItem.achievementPct ?? 0) >= 100 ? 'text-teal-700' : 'text-red-700'
                      }`}
                    >
                      {formatPercent(hoveredItem.achievementPct, 1)}
                    </span>
                  </div>
                </>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500">Avg Txn Value</span>
                <span className="font-mono text-slate-700">{formatMonetary(hoveredItem.atv, currency, 2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Return Rate</span>
                <span className="font-mono text-slate-700">{formatPercent(hoveredItem.returnRatePct, 2)}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
