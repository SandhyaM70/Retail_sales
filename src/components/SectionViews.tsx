import React from 'react';
import {
  CategoryPerformance,
  CurrencyInfo,
  DashboardKPIs,
  FilterState,
  RegionPerformance,
  StorePerformance,
} from '../types/retail';
import { formatMonetary, formatNumber, formatPercent } from '../utils/formatters';
import { CategoryPerformanceChart } from './charts/CategoryPerformanceChart';
import { SalesByRegionChart } from './charts/SalesByRegionChart';
import { StockoutRiskChart } from './charts/StockoutRiskChart';
import { StoreLeaderboard } from './charts/StoreLeaderboard';

interface RegionalAnalysisViewProps {
  regions: RegionPerformance[];
  currency: CurrencyInfo;
  filters: FilterState;
  onToggleRegion: (region: string) => void;
}

export function RegionalAnalysisView({
  regions,
  currency,
  filters,
  onToggleRegion,
}: RegionalAnalysisViewProps) {
  return (
    <div className="space-y-6">
      <SalesByRegionChart
        data={regions}
        currency={currency}
        selectedRegions={filters.regions}
        onToggleRegion={onToggleRegion}
      />

      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="mb-4">
          <h3 className="text-base font-semibold text-slate-900">Regional Performance Matrix</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Click any region row to filter dashboard metrics · {regions.length} region(s) evaluated
          </p>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
              <tr>
                <th className="py-2.5 px-3">Region</th>
                <th className="py-2.5 px-3 text-right">Stores</th>
                <th className="py-2.5 px-3 text-right">Net Sales</th>
                <th className="py-2.5 px-3 text-right">Share</th>
                <th className="py-2.5 px-3 text-right">Sales Target</th>
                <th className="py-2.5 px-3 text-right">Achievement</th>
                <th className="py-2.5 px-3 text-right">ATV</th>
                <th className="py-2.5 px-3 text-right">Return Rate</th>
                <th className="py-2.5 px-3 text-right">Discount Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {regions.map((r) => {
                const isSelected = filters.regions.includes(r.region);
                return (
                  <tr
                    key={r.region}
                    onClick={() => onToggleRegion(r.region)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-2.5 px-3 font-medium text-slate-900">{r.region}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                      {r.storeCount}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {formatMonetary(r.netSales, currency)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                      {r.salesSharePct.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                      {r.salesTarget > 0 ? formatMonetary(r.salesTarget, currency) : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      <span
                        className={
                          r.achievementPct === null
                            ? 'text-slate-400'
                            : r.achievementPct >= 100
                              ? 'text-teal-700 font-semibold'
                              : r.achievementPct >= 90
                                ? 'text-amber-700 font-medium'
                                : 'text-red-700 font-semibold'
                        }
                      >
                        {formatPercent(r.achievementPct, 1)}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {formatMonetary(r.atv, currency, 2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {formatPercent(r.returnRatePct, 2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {formatPercent(r.discountRatePct, 2)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

interface CategoryAnalysisViewProps {
  categories: CategoryPerformance[];
  kpis: DashboardKPIs;
  currency: CurrencyInfo;
  filters: FilterState;
  onToggleCategory: (category: string) => void;
}

export function CategoryAnalysisView({
  categories,
  kpis,
  currency,
  filters,
  onToggleCategory,
}: CategoryAnalysisViewProps) {
  return (
    <div className="space-y-6">
      <CategoryPerformanceChart
        data={categories}
        currency={currency}
        hasReturnData={kpis.hasReturnData}
        selectedCategories={filters.categories}
        onToggleCategory={onToggleCategory}
      />

      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="mb-4">
          <h3 className="text-base font-semibold text-slate-900">Product Category Scorecard</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Click any category row to filter · {categories.length} category/categories evaluated
          </p>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
              <tr>
                <th className="py-2.5 px-3">Product Category</th>
                <th className="py-2.5 px-3 text-right">Net Sales</th>
                <th className="py-2.5 px-3 text-right">Share</th>
                <th className="py-2.5 px-3 text-right">Target Ach %</th>
                <th className="py-2.5 px-3 text-right">Transactions</th>
                <th className="py-2.5 px-3 text-right">Return Amt</th>
                <th className="py-2.5 px-3 text-right">Return Rate</th>
                <th className="py-2.5 px-3 text-right">Discount Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {categories.map((c) => {
                const isSelected = filters.categories.includes(c.category);
                return (
                  <tr
                    key={c.category}
                    onClick={() => onToggleCategory(c.category)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-2.5 px-3 font-medium text-slate-900">{c.category}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {formatMonetary(c.netSales, currency)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                      {c.salesSharePct.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      <span
                        className={
                          c.achievementPct === null
                            ? 'text-slate-400'
                            : c.achievementPct >= 100
                              ? 'text-teal-700 font-semibold'
                              : c.achievementPct >= 90
                                ? 'text-amber-700'
                                : 'text-red-700 font-semibold'
                        }
                      >
                        {formatPercent(c.achievementPct, 1)}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                      {c.transactions > 0 ? formatNumber(c.transactions) : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {kpis.hasReturnData ? formatMonetary(c.returnAmount, currency) : 'N/A'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      <span
                        className={
                          c.returnRatePct === null
                            ? 'text-slate-400'
                            : c.returnRatePct >= 6
                              ? 'text-red-700 font-semibold'
                              : c.returnRatePct >= 3.5
                                ? 'text-amber-700'
                                : 'text-slate-700'
                        }
                      >
                        {formatPercent(c.returnRatePct, 2)}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {formatPercent(c.discountRatePct, 2)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

interface StorePerformanceViewProps {
  stores: StorePerformance[];
  categories: CategoryPerformance[];
  kpis: DashboardKPIs;
  currency: CurrencyInfo;
  filters: FilterState;
  onToggleStore: (storeId: string) => void;
}

export function StorePerformanceView({
  stores,
  categories,
  kpis,
  currency,
  filters,
  onToggleStore,
}: StorePerformanceViewProps) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <StoreLeaderboard
          data={stores}
          currency={currency}
          selectedStores={filters.stores}
          onToggleStore={onToggleStore}
        />
        <StockoutRiskChart
          stores={stores}
          categories={categories}
          currency={currency}
          hasStockoutData={kpis.hasStockoutData}
          selectedStores={filters.stores}
          onToggleStore={onToggleStore}
        />
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="mb-4">
          <h3 className="text-base font-semibold text-slate-900">Complete Store Operations Table</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Click any store row to isolate its performance · {stores.length} store(s) in current filter scope
          </p>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
              <tr>
                <th className="py-2.5 px-3">Store ID</th>
                <th className="py-2.5 px-3">Store Name</th>
                <th className="py-2.5 px-3">Region / City</th>
                <th className="py-2.5 px-3">Format</th>
                <th className="py-2.5 px-3 text-right">Net Sales</th>
                <th className="py-2.5 px-3 text-right">Target</th>
                <th className="py-2.5 px-3 text-right">Ach %</th>
                <th className="py-2.5 px-3 text-right">ATV</th>
                <th className="py-2.5 px-3 text-right">Return %</th>
                <th className="py-2.5 px-3 text-right">Stockout Risk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stores.map((s) => {
                const isSelected = filters.stores.includes(s.storeId);
                return (
                  <tr
                    key={s.storeId}
                    onClick={() => onToggleStore(s.storeId)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap">{s.storeId}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap">{s.storeName}</td>
                    <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                      {s.region} · {s.city}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">{s.storeFormat}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {formatMonetary(s.netSales, currency)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {s.salesTarget > 0 ? formatMonetary(s.salesTarget, currency) : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      <span
                        className={
                          s.achievementPct === null
                            ? 'text-slate-400'
                            : s.achievementPct >= 100
                              ? 'text-teal-700 font-semibold'
                              : s.achievementPct >= 90
                                ? 'text-amber-700'
                                : 'text-red-700 font-semibold'
                        }
                      >
                        {formatPercent(s.achievementPct, 1)}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {formatMonetary(s.atv, currency, 2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {formatPercent(s.returnRatePct, 2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {!kpis.hasStockoutData ? (
                        <span className="text-slate-400">Unavailable</span>
                      ) : (
                        <span
                          className={
                            s.riskTier === 'High'
                              ? 'text-red-700 font-semibold'
                              : s.riskTier === 'Moderate'
                                ? 'text-amber-700 font-medium'
                                : 'text-teal-700'
                          }
                        >
                          {s.riskTier} ({s.riskScore.toFixed(0)})
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
