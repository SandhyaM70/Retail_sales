import React from 'react';
import { Download, FileSpreadsheet, FileText, MapPin, Trophy } from 'lucide-react';
import {
  BusinessInsights,
  CategoryPerformance,
  CurrencyInfo,
  DashboardKPIs,
  EnrichedSalesRecord,
  FilterState,
  RegionPerformance,
  StorePerformance,
} from '../types/retail';
import { DataExplorerTable } from './DataExplorerTable';
import {
  exportFilteredSalesCSV,
  exportInsightsReport,
  exportRegionalPerformanceCSV,
  exportStoreLeaderboardCSV,
} from '../utils/exporters';

interface ExportCenterPanelProps {
  filteredRecords: EnrichedSalesRecord[];
  regions: RegionPerformance[];
  categories: CategoryPerformance[];
  stores: StorePerformance[];
  insights: BusinessInsights;
  kpis: DashboardKPIs;
  filters: FilterState;
  currency: CurrencyInfo;
}

export function ExportCenterPanel({
  filteredRecords,
  regions,
  categories,
  stores,
  insights,
  kpis,
  filters,
  currency,
}: ExportCenterPanelProps) {
  const isDisabled = filteredRecords.length === 0;

  const cards = [
    {
      title: 'Filtered Sales Records (CSV)',
      description:
        'Full joined weekly sales rows reflecting active Week, Region, Store, City, Format, and Category filters, including calculated achievement %, ATV, return rate, and discount rate.',
      meta: `${filteredRecords.length.toLocaleString()} filtered records`,
      icon: FileSpreadsheet,
      actionLabel: 'Download Sales CSV',
      onClick: () => exportFilteredSalesCSV(filteredRecords),
    },
    {
      title: 'Regional Performance Report (CSV)',
      description:
        'Aggregated regional summary comparing active stores, net sales, sales share %, target achievement, ATV, return rate, discount rate, and stockout incidence.',
      meta: `${regions.length} region(s) in current scope`,
      icon: MapPin,
      actionLabel: 'Download Regional Report',
      onClick: () => exportRegionalPerformanceCSV(regions),
    },
    {
      title: 'Store Leaderboard (CSV)',
      description:
        'Ranked store-level scorecard showing rank, store metadata, net sales, sales target, variance, target achievement %, ATV, returns, discounts, and stockout risk tier.',
      meta: `${stores.length} store(s) ranked`,
      icon: Trophy,
      actionLabel: 'Download Store Leaderboard',
      onClick: () => exportStoreLeaderboardCSV(stores),
    },
    {
      title: 'Executive Business Insights Report (TXT)',
      description:
        'Formatted summary containing executive KPIs, all 9 structured insights (observation, supporting metric, implication, suggested action), regional benchmarks, and category metrics.',
      meta: `${insights.structuredInsights.length} insight sections included`,
      icon: FileText,
      actionLabel: 'Download Insights Report',
      onClick: () =>
        exportInsightsReport(insights, kpis, filters, regions, categories, stores, currency),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-lg font-semibold text-slate-900">Export Center</h2>
        <p className="text-sm text-slate-600 mt-1">
          Download analysis-ready CSV datasets and executive reports. Every export strictly reflects your currently applied dashboard filters.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center text-[#0F294A] shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-mono text-slate-500 tabular-nums">{card.meta}</span>
                </div>
                <h3 className="text-base font-semibold text-slate-900">{card.title}</h3>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{card.description}</p>
              </div>

              <button
                type="button"
                disabled={isDisabled}
                onClick={card.onClick}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F294A] text-white text-xs font-medium hover:bg-[#1E3A8A] transition-colors disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed self-start"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{card.actionLabel}</span>
              </button>
            </div>
          );
        })}
      </div>

      <DataExplorerTable records={filteredRecords} currency={currency} />
    </div>
  );
}
