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
import { safeDivide, safePct } from './analytics';
import { formatMonetary, formatNumber, formatPercent } from './formatters';

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportFilteredSalesCSV(records: EnrichedSalesRecord[]): void {
  const headers = [
    'Week',
    'Store ID',
    'Store Name',
    'Region',
    'City',
    'Store Format',
    'Product Category',
    'Net Sales',
    'Gross Sales',
    'Sales Target',
    'Target Achievement (%)',
    'Transactions',
    'Average Transaction Value',
    'Return Amount',
    'Return Rate (%)',
    'Discount Amount',
    'Discount Rate (%)',
    'Stockout Days',
    'Stockout Events',
    'Ending Inventory',
    'Reorder Point',
    'Stockout Indicator',
  ];

  const rows = records.map((r) => {
    const gross = r.grossSales !== null && r.grossSales >= r.netSales ? r.grossSales : r.netSales + (r.discountAmount ?? 0);
    const ach = r.salesTarget !== null && r.salesTarget > 0 ? safePct(r.netSales, r.salesTarget) : null;
    const atv = r.transactions !== null && r.transactions > 0 ? safeDivide(r.netSales, r.transactions) : null;
    const retRate = r.returnAmount !== null ? safePct(r.returnAmount, r.netSales) : null;
    const discRate = r.discountAmount !== null ? safePct(r.discountAmount, gross) : null;

    return [
      r.week,
      r.storeId,
      r.storeName,
      r.region,
      r.city,
      r.storeFormat,
      r.category,
      r.netSales.toFixed(2),
      gross.toFixed(2),
      r.salesTarget !== null ? r.salesTarget.toFixed(2) : '',
      ach !== null ? ach.toFixed(2) : '',
      r.transactions !== null ? r.transactions : '',
      atv !== null ? atv.toFixed(2) : '',
      r.returnAmount !== null ? r.returnAmount.toFixed(2) : '',
      retRate !== null ? retRate.toFixed(2) : '',
      r.discountAmount !== null ? r.discountAmount.toFixed(2) : '',
      discRate !== null ? discRate.toFixed(2) : '',
      r.stockoutDays !== null ? r.stockoutDays : '',
      r.stockoutEvents !== null ? r.stockoutEvents : '',
      r.endingInventory !== null ? r.endingInventory : '',
      r.reorderPoint !== null ? r.reorderPoint : '',
      r.hasStockoutIndicator ? 'Yes' : 'No',
    ].map(escapeCsvCell);
  });

  const csvContent = [headers.map(escapeCsvCell).join(','), ...rows.map((row) => row.join(','))].join('\r\n');
  const stamp = new Date().toISOString().slice(0, 10);
  triggerDownload(csvContent, `retail_filtered_sales_${stamp}.csv`, 'text/csv;charset=utf-8;');
}

export function exportRegionalPerformanceCSV(regions: RegionPerformance[]): void {
  const headers = [
    'Region',
    'Active Stores',
    'Net Sales',
    'Sales Share (%)',
    'Sales Target',
    'Variance',
    'Target Achievement (%)',
    'Transactions',
    'Average Transaction Value',
    'Return Amount',
    'Return Rate (%)',
    'Discount Amount',
    'Discount Rate (%)',
    'Stockout Incidence (%)',
  ];

  const rows = regions.map((r) =>
    [
      r.region,
      r.storeCount,
      r.netSales.toFixed(2),
      r.salesSharePct.toFixed(2),
      r.salesTarget.toFixed(2),
      r.variance.toFixed(2),
      r.achievementPct !== null ? r.achievementPct.toFixed(2) : '',
      r.transactions,
      r.atv !== null ? r.atv.toFixed(2) : '',
      r.returnAmount.toFixed(2),
      r.returnRatePct !== null ? r.returnRatePct.toFixed(2) : '',
      r.discountAmount.toFixed(2),
      r.discountRatePct !== null ? r.discountRatePct.toFixed(2) : '',
      r.stockoutRatePct.toFixed(2),
    ].map(escapeCsvCell)
  );

  const csvContent = [headers.map(escapeCsvCell).join(','), ...rows.map((row) => row.join(','))].join('\r\n');
  const stamp = new Date().toISOString().slice(0, 10);
  triggerDownload(csvContent, `regional_performance_report_${stamp}.csv`, 'text/csv;charset=utf-8;');
}

export function exportStoreLeaderboardCSV(stores: StorePerformance[]): void {
  const headers = [
    'Rank',
    'Store ID',
    'Store Name',
    'Region',
    'City',
    'Store Format',
    'Net Sales',
    'Sales Target',
    'Variance',
    'Target Achievement (%)',
    'Transactions',
    'Average Transaction Value',
    'Return Amount',
    'Return Rate (%)',
    'Discount Amount',
    'Discount Rate (%)',
    'Stockout Days',
    'Stockout Events',
    'Stockout Risk Score',
    'Stockout Risk Tier',
  ];

  const rows = stores.map((s, idx) =>
    [
      idx + 1,
      s.storeId,
      s.storeName,
      s.region,
      s.city,
      s.storeFormat,
      s.netSales.toFixed(2),
      s.salesTarget.toFixed(2),
      s.variance.toFixed(2),
      s.achievementPct !== null ? s.achievementPct.toFixed(2) : '',
      s.transactions,
      s.atv !== null ? s.atv.toFixed(2) : '',
      s.returnAmount.toFixed(2),
      s.returnRatePct !== null ? s.returnRatePct.toFixed(2) : '',
      s.discountAmount.toFixed(2),
      s.discountRatePct !== null ? s.discountRatePct.toFixed(2) : '',
      s.stockoutDays,
      s.stockoutEvents,
      s.riskScore.toFixed(1),
      s.riskTier,
    ].map(escapeCsvCell)
  );

  const csvContent = [headers.map(escapeCsvCell).join(','), ...rows.map((row) => row.join(','))].join('\r\n');
  const stamp = new Date().toISOString().slice(0, 10);
  triggerDownload(csvContent, `store_leaderboard_${stamp}.csv`, 'text/csv;charset=utf-8;');
}

export function exportInsightsReport(
  insights: BusinessInsights,
  kpis: DashboardKPIs,
  filters: FilterState,
  regions: RegionPerformance[],
  categories: CategoryPerformance[],
  stores: StorePerformance[],
  currency: CurrencyInfo
): void {
  const stamp = new Date().toISOString().slice(0, 10);
  const filterSummary = [
    `Weeks: ${filters.weeks.length ? filters.weeks.join(', ') : 'All'}`,
    `Regions: ${filters.regions.length ? filters.regions.join(', ') : 'All'}`,
    `Stores: ${filters.stores.length ? filters.stores.join(', ') : 'All'}`,
    `Cities: ${filters.cities.length ? filters.cities.join(', ') : 'All'}`,
    `Formats: ${filters.storeFormats.length ? filters.storeFormats.join(', ') : 'All'}`,
    `Categories: ${filters.categories.length ? filters.categories.join(', ') : 'All'}`,
  ].join(' | ');

  const lines: string[] = [
    'RETAIL SALES INTELLIGENCE — EXECUTIVE BUSINESS INSIGHTS REPORT',
    `Generated: ${new Date().toLocaleString()}`,
    `Currency Mode: ${currency.source}`,
    `Filter Scope: ${filterSummary}`,
    `Analyzed Records: ${formatNumber(kpis.recordCount)} rows across ${formatNumber(kpis.activeStoreCount)} active store(s)`,
    '',
    '====================================================================',
    '1. EXECUTIVE KPI SUMMARY',
    '====================================================================',
    `Total Net Sales:           ${formatMonetary(kpis.totalNetSales, currency, 2)}`,
    `Total Sales Target:        ${kpis.hasTargetData ? formatMonetary(kpis.totalSalesTarget, currency, 2) : 'N/A'}`,
    `Target Achievement:        ${formatPercent(kpis.targetAchievementPct, 2)}`,
    `Average Transaction Value: ${formatMonetary(kpis.averageTransactionValue, currency, 2)} (${formatNumber(kpis.totalTransactions)} transactions)`,
    `Return Rate:               ${formatPercent(kpis.returnRatePct, 2)} (${formatMonetary(kpis.totalReturnAmount, currency, 2)} returned)`,
    `Discount Rate:             ${formatPercent(kpis.discountRatePct, 2)} (${formatMonetary(kpis.totalDiscountAmount, currency, 2)} discounted)`,
    '',
    '====================================================================',
    '2. STRUCTURED BUSINESS INSIGHTS & ACTION PLAN',
    '====================================================================',
  ];

  insights.structuredInsights.forEach((item, idx) => {
    lines.push(`${idx + 1}. ${item.topic} [${item.severity.toUpperCase()}]`);
    lines.push(`   Observation:          ${item.observation}`);
    lines.push(`   Supporting Metric:    ${item.supportingMetric}`);
    lines.push(`   Business Implication: ${item.businessImplication}`);
    lines.push(`   Suggested Action:     ${item.suggestedAction}`);
    lines.push('');
  });

  lines.push(
    '====================================================================',
    '3. REGIONAL PERFORMANCE BENCHMARK',
    '===================================================================='
  );
  regions.forEach((r) => {
    lines.push(
      `  - ${r.region.padEnd(18)} | Sales: ${formatMonetary(r.netSales, currency).padStart(12)} | Target Ach: ${formatPercent(r.achievementPct, 1).padStart(7)} | Return Rate: ${formatPercent(r.returnRatePct, 2).padStart(7)} | Stores: ${r.storeCount}`
    );
  });

  lines.push(
    '',
    '====================================================================',
    '4. CATEGORY PERFORMANCE SUMMARY',
    '===================================================================='
  );
  categories.forEach((c) => {
    lines.push(
      `  - ${c.category.padEnd(22)} | Sales: ${formatMonetary(c.netSales, currency).padStart(12)} (${c.salesSharePct.toFixed(1)}%) | Return Rate: ${formatPercent(c.returnRatePct, 2).padStart(7)} | Discount Rate: ${formatPercent(c.discountRatePct, 2).padStart(7)}`
    );
  });

  lines.push('', `Evaluated Stores: ${stores.length} | Evaluated Categories: ${categories.length}`);

  triggerDownload(lines.join('\n'), `business_insights_report_${stamp}.txt`, 'text/plain;charset=utf-8;');
}
