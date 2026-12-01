import React, { useMemo, useState } from 'react';
import { CategoryPerformance, CurrencyInfo, StorePerformance } from '../../types/retail';
import { useContainerWidth } from '../../hooks/useContainerWidth';
import { formatCompactMonetary, formatMonetary, formatPercent } from '../../utils/formatters';

interface StockoutRiskChartProps {
  stores: StorePerformance[];
  categories: CategoryPerformance[];
  currency: CurrencyInfo;
  hasStockoutData: boolean;
  selectedStores: string[];
  onToggleStore: (storeId: string) => void;
}

type RiskView = 'stores' | 'categories';

export function StockoutRiskChart({
  stores,
  categories,
  currency,
  hasStockoutData,
  selectedStores,
  onToggleStore,
}: StockoutRiskChartProps) {
  const { ref, width } = useContainerWidth(540);
  const [view, setView] = useState<RiskView>('stores');
  const [hoveredStoreId, setHoveredStoreId] = useState<string | null>(null);

  const height = 270;
  const pad = { top: 20, right: 20, bottom: 38, left: 64 };
  const chartW = Math.max(200, width - pad.left - pad.right);
  const chartH = height - pad.top - pad.bottom;

  const { maxSales, yTicks, highCount, modCount, lowCount } = useMemo(() => {
    let maxS = 0;
    let h = 0;
    let m = 0;
    let l = 0;
    for (const s of stores) {
      if (s.netSales > maxS) maxS = s.netSales;
      if (s.riskTier === 'High') h++;
      else if (s.riskTier === 'Moderate') m++;
      else l++;
    }
    const niceMax = maxS > 0 ? maxS * 1.12 : 1000;
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((r) => niceMax * r);
    return { maxSales: niceMax, yTicks: ticks, highCount: h, modCount: m, lowCount: l };
  }, [stores]);

  const sortedCategories = useMemo(
    () => [...categories].sort((a, b) => b.stockoutIncidencePct - a.stockoutIncidencePct || b.stockoutEvents - a.stockoutEvents),
    [categories]
  );

  const xForRisk = (score: number) => {
    const clamped = Math.max(0, Math.min(100, score));
    return pad.left + (clamped / 100) * chartW;
  };

  const yForSales = (sales: number) => {
    const ratio = Math.max(0, Math.min(1, sales / maxSales));
    return pad.top + chartH - ratio * chartH;
  };

  const riskColor = (tier: StorePerformance['riskTier']) => {
    if (tier === 'High') return '#DC2626';
    if (tier === 'Moderate') return '#D97706';
    return '#0D9488';
  };

  const hoveredStore = stores.find((d) => d.storeId === hoveredStoreId) ?? null;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">Stockout Risk Analysis</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {view === 'stores'
              ? 'Store stockout risk score (0–100) vs. net sales exposure · Click a node to filter'
              : 'Product category stockout incidence (%) and event count'}
          </p>
        </div>

        {hasStockoutData && (
          <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setView('stores')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'stores' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              By Store
            </button>
            <button
              type="button"
              onClick={() => setView('categories')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'categories' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              By Category
            </button>
          </div>
        )}
      </div>

      {!hasStockoutData ? (
        <div className="h-[270px] flex flex-col items-center justify-center text-center px-6 bg-slate-50/60 rounded-lg border border-dashed border-slate-200">
          <p className="text-sm font-semibold text-slate-800">Stockout analysis unavailable</p>
          <p className="text-xs text-slate-500 mt-1 max-w-md">
            The uploaded dataset lacks sufficient inventory or stockout fields (such as Stockout Days, Stockout Events, Stockout Flag, or Ending Inventory & Reorder Point).
          </p>
        </div>
      ) : view === 'categories' ? (
        <div className="space-y-2.5 max-h-[280px] overflow-y-auto pr-1 pt-2">
          {sortedCategories.map((c) => (
            <div key={c.category} className="rounded-lg border border-slate-100 bg-slate-50/50 px-3 py-2.5">
              <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                <span className="font-medium text-slate-900">{c.category}</span>
                <span className="font-mono tabular-nums text-slate-700">
                  {formatPercent(c.stockoutIncidencePct, 1)} incidence · {c.stockoutEvents} events
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-200/70 overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    c.stockoutIncidencePct >= 30
                      ? 'bg-red-600'
                      : c.stockoutIncidencePct >= 12
                        ? 'bg-amber-500'
                        : 'bg-teal-600'
                  }`}
                  style={{ width: `${Math.max(3, Math.min(100, c.stockoutIncidencePct))}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      ) : stores.length === 0 ? (
        <div className="h-[270px] flex items-center justify-center text-sm text-slate-400">
          No stores match the active filters.
        </div>
      ) : (
        <>
          <div className="flex items-center gap-4 text-xs font-medium tabular-nums mb-2">
            <span className="inline-flex items-center gap-1.5 text-red-700">
              <span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" />
              <span>High Risk ({highCount})</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-amber-700">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
              <span>Moderate ({modCount})</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-teal-700">
              <span className="w-2.5 h-2.5 rounded-full bg-teal-600 inline-block" />
              <span>Low ({lowCount})</span>
            </span>
          </div>

          <div ref={ref} className="relative w-full">
            <svg
              width={width}
              height={height}
              className="overflow-visible select-none"
              onMouseLeave={() => setHoveredStoreId(null)}
            >
              <rect
                x={xForRisk(40)}
                y={pad.top}
                width={Math.max(0, pad.left + chartW - xForRisk(40))}
                height={chartH}
                fill="#FEF2F2"
                opacity={0.75}
              />
              <rect
                x={xForRisk(15)}
                y={pad.top}
                width={Math.max(0, xForRisk(40) - xForRisk(15))}
                height={chartH}
                fill="#FFFBEB"
                opacity={0.55}
              />

              {yTicks.map((tick, idx) => {
                const y = yForSales(tick);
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

              <line
                x1={xForRisk(15)}
                y1={pad.top}
                x2={xForRisk(15)}
                y2={pad.top + chartH}
                stroke="#F59E0B"
                strokeWidth={1}
                strokeDasharray="4 3"
              />
              <line
                x1={xForRisk(40)}
                y1={pad.top}
                x2={xForRisk(40)}
                y2={pad.top + chartH}
                stroke="#DC2626"
                strokeWidth={1.25}
                strokeDasharray="4 3"
              />
              <text x={xForRisk(40) + 6} y={pad.top + 12} className="fill-red-700 text-[10px] font-medium">
                High Risk Threshold (40)
              </text>

              {[0, 20, 40, 60, 80, 100].map((val) => (
                <text
                  key={val}
                  x={xForRisk(val)}
                  y={height - 14}
                  textAnchor="middle"
                  className="fill-slate-500 text-[11px] font-mono tabular-nums"
                >
                  {val}
                </text>
              ))}
              <text
                x={pad.left + chartW / 2}
                y={height - 1}
                textAnchor="middle"
                className="fill-slate-400 text-[10px]"
              >
                Stockout Risk Score
              </text>

              {stores.map((s) => {
                const cx = xForRisk(s.riskScore);
                const cy = yForSales(s.netSales);
                const isSelected = selectedStores.includes(s.storeId);
                const dimmed = selectedStores.length > 0 && !isSelected;
                const isHovered = hoveredStoreId === s.storeId;

                return (
                  <g
                    key={s.storeId}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredStoreId(s.storeId)}
                    onClick={() => onToggleStore(s.storeId)}
                  >
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isHovered || isSelected ? 7.5 : 5.5}
                      fill={riskColor(s.riskTier)}
                      fillOpacity={dimmed ? 0.3 : 0.85}
                      stroke={isSelected || isHovered ? '#0F172A' : '#FFFFFF'}
                      strokeWidth={isSelected || isHovered ? 2 : 1.5}
                    />
                  </g>
                );
              })}
            </svg>

            {hoveredStore && (
              <div
                className="pointer-events-none absolute top-2 z-20 w-60 rounded-lg border border-slate-200 bg-white/95 backdrop-blur-xs p-3 shadow-md text-xs"
                style={{
                  left:
                    xForRisk(hoveredStore.riskScore) > width * 0.55
                      ? Math.max(8, xForRisk(hoveredStore.riskScore) - 252)
                      : Math.min(width - 248, xForRisk(hoveredStore.riskScore) + 12),
                }}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="font-semibold text-slate-900 truncate">{hoveredStore.storeName}</span>
                  <span
                    className={`font-semibold shrink-0 ${
                      hoveredStore.riskTier === 'High'
                        ? 'text-red-700'
                        : hoveredStore.riskTier === 'Moderate'
                          ? 'text-amber-700'
                          : 'text-teal-700'
                    }`}
                  >
                    {hoveredStore.riskTier} Risk
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mb-2">
                  {hoveredStore.region} · {hoveredStore.city}
                </p>
                <div className="space-y-1 tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Risk Score</span>
                    <span className="font-mono font-medium text-slate-900">
                      {hoveredStore.riskScore.toFixed(1)} / 100
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Stockout Incidence</span>
                    <span className="font-mono text-slate-700">
                      {formatPercent(hoveredStore.stockoutIncidencePct, 1)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Stockout Days / Events</span>
                    <span className="font-mono text-slate-700">
                      {hoveredStore.stockoutDays}d / {hoveredStore.stockoutEvents}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Sales Exposure</span>
                    <span className="font-mono font-medium text-slate-900">
                      {formatMonetary(hoveredStore.netSales, currency)}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
