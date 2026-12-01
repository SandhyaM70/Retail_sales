import React, { useMemo, useState } from 'react';
import { CurrencyInfo, StorePerformance } from '../../types/retail';
import { formatCompactMonetary, formatMonetary, formatPercent } from '../../utils/formatters';

interface StoreLeaderboardProps {
  data: StorePerformance[];
  currency: CurrencyInfo;
  selectedStores: string[];
  onToggleStore: (storeId: string) => void;
}

type ViewMode = 'all' | 'top' | 'bottom';

export function StoreLeaderboard({
  data,
  currency,
  selectedStores,
  onToggleStore,
}: StoreLeaderboardProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('all');

  // Data comes sorted descending by netSales
  const topIds = useMemo(() => new Set(data.slice(0, 3).map((s) => s.storeId)), [data]);
  const bottomIds = useMemo(
    () => new Set(data.length > 3 ? data.slice(-3).map((s) => s.storeId) : []),
    [data]
  );

  const visibleRows = useMemo(() => {
    if (viewMode === 'top') return data.slice(0, 5);
    if (viewMode === 'bottom') return [...data].reverse().slice(0, 5);
    return data;
  }, [data, viewMode]);

  const maxNetSales = useMemo(() => Math.max(1, ...data.map((d) => d.netSales)), [data]);

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">Store Leaderboard</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Ranked by net sales · Highlights top 3 and bottom 3 performers · Click to filter
          </p>
        </div>

        <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200 self-start sm:self-auto">
          {(
            [
              { id: 'all', label: `All (${data.length})` },
              { id: 'top', label: 'Top 5' },
              { id: 'bottom', label: 'Bottom 5' },
            ] as { id: ViewMode; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewMode(tab.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {visibleRows.length === 0 ? (
        <div className="h-[260px] flex items-center justify-center text-sm text-slate-400">
          No stores match the active filters.
        </div>
      ) : (
        <div className="overflow-x-auto max-h-[340px] overflow-y-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-slate-50 border-y border-slate-200 text-[11px] font-semibold text-slate-500">
              <tr>
                <th className="py-2 pl-2 pr-2 w-8">#</th>
                <th className="py-2 pr-3">Store & Region</th>
                <th className="py-2 pr-3">Sales vs Max</th>
                <th className="py-2 pr-3 text-right">Net Sales</th>
                <th className="py-2 pr-3 text-right">Target</th>
                <th className="py-2 pr-2 text-right">Ach %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {visibleRows.map((s) => {
                const rank = data.findIndex((item) => item.storeId === s.storeId) + 1;
                const isSelected = selectedStores.includes(s.storeId);
                const dimmed = selectedStores.length > 0 && !isSelected;
                const isTop = topIds.has(s.storeId);
                const isBottom = bottomIds.has(s.storeId);
                const barWidth = Math.max(3, (s.netSales / maxNetSales) * 100);
                const ach = s.achievementPct;

                return (
                  <tr
                    key={s.storeId}
                    onClick={() => onToggleStore(s.storeId)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                    } ${dimmed ? 'opacity-45' : ''}`}
                    title={`Click to filter by ${s.storeName} (${s.storeId})`}
                  >
                    <td className="py-2.5 pl-2 pr-2 font-mono tabular-nums text-slate-500">
                      {rank}
                    </td>
                    <td className="py-2.5 pr-3 min-w-[150px]">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-slate-900 truncate max-w-[160px]">
                          {s.storeName}
                        </span>
                        {isTop && (
                          <span className="text-[10px] font-semibold text-teal-700 shrink-0">
                            Top
                          </span>
                        )}
                        {isBottom && (
                          <span className="text-[10px] font-semibold text-red-700 shrink-0">
                            Bottom
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate max-w-[190px]">
                        {s.region} · {s.city}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 w-24 sm:w-32">
                      <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            isTop ? 'bg-teal-600' : isBottom ? 'bg-red-500' : 'bg-[#0F294A]'
                          }`}
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                      {formatCompactMonetary(s.netSales, currency)}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {s.salesTarget > 0 ? formatCompactMonetary(s.salesTarget, currency) : '—'}
                    </td>
                    <td className="py-2.5 pr-2 text-right font-mono tabular-nums whitespace-nowrap">
                      <span
                        className={
                          ach === null
                            ? 'text-slate-400'
                            : ach >= 100
                              ? 'text-teal-700 font-semibold'
                              : ach >= 90
                                ? 'text-amber-700 font-medium'
                                : 'text-red-700 font-semibold'
                        }
                      >
                        {formatPercent(ach, 1)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
