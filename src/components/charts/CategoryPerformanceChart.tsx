import React, { useMemo, useState } from 'react';
import { CategoryPerformance, CurrencyInfo } from '../../types/retail';
import { formatCompactMonetary, formatMonetary, formatPercent } from '../../utils/formatters';

interface CategoryPerformanceChartProps {
  data: CategoryPerformance[];
  currency: CurrencyInfo;
  hasReturnData: boolean;
  selectedCategories: string[];
  onToggleCategory: (category: string) => void;
}

type CategorySort = 'netSales' | 'returnRatePct' | 'discountRatePct' | 'achievementPct';

export function CategoryPerformanceChart({
  data,
  currency,
  hasReturnData,
  selectedCategories,
  onToggleCategory,
}: CategoryPerformanceChartProps) {
  const [sortBy, setSortBy] = useState<CategorySort>('netSales');
  const [hoveredCat, setHoveredCat] = useState<string | null>(null);

  const sortedData = useMemo(() => {
    const copy = [...data];
    copy.sort((a, b) => {
      if (sortBy === 'returnRatePct') return (b.returnRatePct ?? -1) - (a.returnRatePct ?? -1);
      if (sortBy === 'discountRatePct') return (b.discountRatePct ?? -1) - (a.discountRatePct ?? -1);
      if (sortBy === 'achievementPct') return (b.achievementPct ?? -1) - (a.achievementPct ?? -1);
      return b.netSales - a.netSales;
    });
    return copy;
  }, [data, sortBy]);

  const maxSales = useMemo(() => Math.max(1, ...sortedData.map((d) => d.netSales)), [sortedData]);

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">Category Performance</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Ranked by net sales{hasReturnData ? ' with category return rate' : ''} · Click a category to filter
          </p>
        </div>

        <select
          aria-label="Sort product categories"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as CategorySort)}
          className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-blue-700 cursor-pointer self-start sm:self-auto"
        >
          <option value="netSales">Sort: Net Sales</option>
          {hasReturnData && <option value="returnRatePct">Sort: Return Rate %</option>}
          <option value="discountRatePct">Sort: Discount Rate %</option>
          <option value="achievementPct">Sort: Target Achievement %</option>
        </select>
      </div>

      {sortedData.length === 0 ? (
        <div className="h-[260px] flex items-center justify-center text-sm text-slate-400">
          No product category data matches the active filters.
        </div>
      ) : (
        <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
          {sortedData.map((d) => {
            const isSelected = selectedCategories.includes(d.category);
            const dimmed = selectedCategories.length > 0 && !isSelected;
            const isHovered = hoveredCat === d.category;
            const widthPct = Math.max(3, (d.netSales / maxSales) * 100);

            return (
              <div
                key={d.category}
                onClick={() => onToggleCategory(d.category)}
                onMouseEnter={() => setHoveredCat(d.category)}
                onMouseLeave={() => setHoveredCat(null)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onToggleCategory(d.category);
                  }
                }}
                className={`rounded-lg px-2.5 py-2 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-teal-50/70 ring-1 ring-teal-300'
                    : isHovered
                      ? 'bg-slate-50'
                      : ''
                } ${dimmed ? 'opacity-45' : ''}`}
              >
                <div className="flex items-center justify-between gap-3 text-xs mb-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-medium text-slate-900 truncate">{d.category}</span>
                    <span className="text-slate-400 font-mono tabular-nums shrink-0">
                      {d.salesSharePct.toFixed(1)}% share
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                    {hasReturnData && (
                      <span
                        className={`text-[11px] font-medium ${
                          (d.returnRatePct ?? 0) >= 6
                            ? 'text-red-700'
                            : (d.returnRatePct ?? 0) >= 3.5
                              ? 'text-amber-700'
                              : 'text-slate-500'
                        }`}
                      >
                        Ret {formatPercent(d.returnRatePct, 2)}
                      </span>
                    )}
                    <span className="font-semibold text-slate-900">
                      {formatCompactMonetary(d.netSales, currency)}
                    </span>
                  </div>
                </div>

                <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${
                      isSelected ? 'bg-teal-700' : 'bg-[#0F294A]'
                    }`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>

                {isHovered && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
                    <span>Net Sales: {formatMonetary(d.netSales, currency)}</span>
                    <span>Target Ach: {formatPercent(d.achievementPct, 1)}</span>
                    {hasReturnData && <span>Return Rate: {formatPercent(d.returnRatePct, 2)}</span>}
                    <span>Discount Rate: {formatPercent(d.discountRatePct, 2)}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
