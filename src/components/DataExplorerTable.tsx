import React, { useMemo, useState } from 'react';
import { ArrowDownUp, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { CurrencyInfo, EnrichedSalesRecord } from '../types/retail';
import { safeDivide, safePct } from '../utils/analytics';
import { formatMonetary, formatNumber, formatPercent } from '../utils/formatters';

interface DataExplorerTableProps {
  records: EnrichedSalesRecord[];
  currency: CurrencyInfo;
}

type SortKey = 'week' | 'storeName' | 'region' | 'category' | 'netSales' | 'salesTarget' | 'returnAmount' | 'discountAmount';

export function DataExplorerTable({ records, currency }: DataExplorerTableProps) {
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('netSales');
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(0);
  const pageSize = 20;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? records.filter(
          (r) =>
            r.storeName.toLowerCase().includes(q) ||
            r.storeId.toLowerCase().includes(q) ||
            r.region.toLowerCase().includes(q) ||
            r.city.toLowerCase().includes(q) ||
            r.category.toLowerCase().includes(q) ||
            r.week.toLowerCase().includes(q)
        )
      : [...records];

    list.sort((a, b) => {
      const dir = sortAsc ? 1 : -1;
      if (sortKey === 'week') return (a.weekSortKey - b.weekSortKey || a.week.localeCompare(b.week)) * dir;
      if (sortKey === 'netSales') return (a.netSales - b.netSales) * dir;
      if (sortKey === 'salesTarget') return ((a.salesTarget ?? 0) - (b.salesTarget ?? 0)) * dir;
      if (sortKey === 'returnAmount') return ((a.returnAmount ?? 0) - (b.returnAmount ?? 0)) * dir;
      if (sortKey === 'discountAmount') return ((a.discountAmount ?? 0) - (b.discountAmount ?? 0)) * dir;
      return String(a[sortKey]).localeCompare(String(b[sortKey])) * dir;
    });
    return list;
  }, [records, search, sortKey, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const pageRows = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(key === 'week' || key === 'storeName' || key === 'region' || key === 'category');
    }
    setPage(0);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">Filtered Sales Records Preview</h3>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            Showing {filtered.length.toLocaleString()} joined rows included in CSV export
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            placeholder="Search store, city, category..."
            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-50 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600"
          />
        </div>
      </div>

      <div className="overflow-x-auto border border-slate-200 rounded-lg">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
            <tr>
              {(
                [
                  { key: 'week', label: 'Week', align: 'left' },
                  { key: 'storeName', label: 'Store', align: 'left' },
                  { key: 'region', label: 'Region / City', align: 'left' },
                  { key: 'category', label: 'Category', align: 'left' },
                  { key: 'netSales', label: 'Net Sales', align: 'right' },
                  { key: 'salesTarget', label: 'Target', align: 'right' },
                ] as { key: SortKey; label: string; align: 'left' | 'right' }[]
              ).map((col) => (
                <th key={col.key} className={`py-2.5 px-3 whitespace-nowrap ${col.align === 'right' ? 'text-right' : ''}`}>
                  <button
                    type="button"
                    onClick={() => handleSort(col.key)}
                    className={`inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer ${
                      col.align === 'right' ? 'flex-row-reverse' : ''
                    }`}
                  >
                    <span>{col.label}</span>
                    <ArrowDownUp className="w-3 h-3 text-slate-400" />
                  </button>
                </th>
              ))}
              <th className="py-2.5 px-3 text-right whitespace-nowrap">Ach %</th>
              <th className="py-2.5 px-3 text-right whitespace-nowrap">Txns</th>
              <th className="py-2.5 px-3 text-right whitespace-nowrap">ATV</th>
              <th className="py-2.5 px-3 text-right whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => handleSort('returnAmount')}
                  className="inline-flex items-center gap-1 flex-row-reverse hover:text-slate-900 cursor-pointer"
                >
                  <span>Return %</span>
                  <ArrowDownUp className="w-3 h-3 text-slate-400" />
                </button>
              </th>
              <th className="py-2.5 px-3 text-right whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => handleSort('discountAmount')}
                  className="inline-flex items-center gap-1 flex-row-reverse hover:text-slate-900 cursor-pointer"
                >
                  <span>Discount %</span>
                  <ArrowDownUp className="w-3 h-3 text-slate-400" />
                </button>
              </th>
              <th className="py-2.5 px-3 text-right whitespace-nowrap">Stockout</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={12} className="py-10 text-center text-slate-400">
                  No rows match your search or filter selection.
                </td>
              </tr>
            ) : (
              pageRows.map((r) => {
                const gross =
                  r.grossSales !== null && r.grossSales >= r.netSales
                    ? r.grossSales
                    : r.netSales + (r.discountAmount ?? 0);
                const ach = r.salesTarget !== null && r.salesTarget > 0 ? safePct(r.netSales, r.salesTarget) : null;
                const atv = r.transactions !== null && r.transactions > 0 ? safeDivide(r.netSales, r.transactions) : null;
                const retRate = r.returnAmount !== null ? safePct(r.returnAmount, r.netSales) : null;
                const discRate = r.discountAmount !== null ? safePct(r.discountAmount, gross) : null;
                const days = r.stockoutDays ?? 0;
                const evts = r.stockoutEvents ?? 0;

                return (
                  <tr key={`${r.rowIndex}-${r.storeId}-${r.week}-${r.category}`} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {r.week}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-900 whitespace-nowrap">{r.storeName}</div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {r.storeId} · {r.storeFormat}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-700">
                      {r.region} · <span className="text-slate-500">{r.city}</span>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-800">{r.category}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                      {formatMonetary(r.netSales, currency, 0)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {r.salesTarget !== null && r.salesTarget > 0 ? formatMonetary(r.salesTarget, currency, 0) : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      <span
                        className={
                          ach === null
                            ? 'text-slate-400'
                            : ach >= 100
                              ? 'text-teal-700 font-medium'
                              : ach >= 90
                                ? 'text-amber-700'
                                : 'text-red-700 font-medium'
                        }
                      >
                        {formatPercent(ach, 1)}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {r.transactions !== null && r.transactions > 0 ? formatNumber(r.transactions) : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {formatMonetary(atv, currency, 2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {formatPercent(retRate, 2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {formatPercent(discRate, 2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {r.hasStockoutIndicator ? (
                        <span className="text-red-700 font-medium">
                          {days > 0 ? `${days}d` : evts > 0 ? `${evts} evt` : 'Flagged'}
                        </span>
                      ) : (
                        <span className="text-slate-400">Clear</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-xs text-slate-600 tabular-nums">
          <span>
            Page {safePage + 1} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages - 1}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
