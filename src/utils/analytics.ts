import {
  BusinessInsights,
  CategoryPerformance,
  CurrencyInfo,
  DashboardKPIs,
  EnrichedSalesRecord,
  FilterOptions,
  FilterState,
  JoinResult,
  ParseResult,
  RegionPerformance,
  StockoutRiskTier,
  StoreMasterRecord,
  StorePerformance,
  StructuredInsight,
  WeeklySalesRecord,
  WeeklyTrendPoint,
} from '../types/retail';
import { formatCompactMonetary, formatMonetary, formatPercent } from './formatters';

export function safeDivide(numerator: number, denominator: number): number | null {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) {
    return null;
  }
  return numerator / denominator;
}

export function safePct(numerator: number, denominator: number): number | null {
  const ratio = safeDivide(numerator, denominator);
  return ratio === null ? null : ratio * 100;
}

function isLowInventory(rec: WeeklySalesRecord): boolean {
  if (rec.endingInventory === null) return false;
  if (rec.endingInventory <= 0) return true;
  if (rec.reorderPoint !== null && rec.reorderPoint > 0) {
    return rec.endingInventory <= rec.reorderPoint;
  }
  return false;
}

function hasRecordStockout(rec: WeeklySalesRecord): boolean {
  if (rec.stockoutFlag === true) return true;
  if ((rec.stockoutDays ?? 0) > 0) return true;
  if ((rec.stockoutEvents ?? 0) > 0) return true;
  if (rec.stockoutRateRaw !== null && rec.stockoutRateRaw > 0) return true;
  if (rec.stockoutRiskRaw && /high|critical|yes|stockout|severe/i.test(rec.stockoutRiskRaw)) return true;
  if (isLowInventory(rec)) return true;
  return false;
}

export function joinSalesWithStores(
  salesParse: ParseResult<WeeklySalesRecord>,
  storeParse: ParseResult<StoreMasterRecord>
): JoinResult {
  const sales = salesParse.records;
  const stores = storeParse.records;

  const storeMap = new Map<string, StoreMasterRecord>();
  for (const s of stores) {
    if (!storeMap.has(s.normalizedStoreId)) {
      storeMap.set(s.normalizedStoreId, s);
    }
  }

  const storeWeekCounts = new Map<string, number>();
  for (const row of sales) {
    const key = `${row.normalizedStoreId}__${row.week}`;
    storeWeekCounts.set(key, (storeWeekCounts.get(key) || 0) + 1);
  }

  let matchedRowCount = 0;
  let unmatchedRowCount = 0;
  const unmatchedSet = new Set<string>();

  const records: EnrichedSalesRecord[] = sales.map((row) => {
    const master = storeMap.get(row.normalizedStoreId);
    if (master) {
      matchedRowCount++;
    } else {
      unmatchedRowCount++;
      unmatchedSet.add(row.storeId);
    }

    let resolvedTarget = row.salesTarget;
    if ((resolvedTarget === null || resolvedTarget <= 0) && master?.weeklyTargetFromMaster && master.weeklyTargetFromMaster > 0) {
      const key = `${row.normalizedStoreId}__${row.week}`;
      const divisor = storeWeekCounts.get(key) || 1;
      resolvedTarget = master.weeklyTargetFromMaster / divisor;
    }

    return {
      ...row,
      salesTarget: resolvedTarget,
      storeName: master ? master.storeName : `Unmatched (${row.storeId})`,
      region: master ? master.region : 'Unmatched Region',
      city: master ? master.city : 'Unmatched City',
      storeFormat: master ? master.storeFormat : 'Unmatched Format',
      isMatchedStore: Boolean(master),
      hasStockoutIndicator: hasRecordStockout(row),
    };
  });

  const impactNotes: string[] = [];
  if (salesParse.quality.invalidRecords > 0) {
    impactNotes.push(
      `${salesParse.quality.invalidRecords} invalid sales row(s) were excluded from KPI sums and charts because they lacked a valid Store ID, Week, or numeric Net Sales.`
    );
  }
  if (storeParse.quality.duplicateCount > 0) {
    impactNotes.push(
      `${storeParse.quality.duplicateCount} duplicate Store ID row(s) in Store Master were deduplicated before joining so sales figures are not multiplied.`
    );
  }
  if (unmatchedRowCount > 0) {
    impactNotes.push(
      `${unmatchedRowCount} sales row(s) had Store IDs absent from Store Master (${Array.from(unmatchedSet).slice(0, 6).join(', ')}). They are preserved under "Unmatched Region" so Total Net Sales remains accurate.`
    );
  }
  if (salesParse.quality.duplicateCount > 0) {
    impactNotes.push(
      `${salesParse.quality.duplicateCount} duplicate (Store ID + Week + Category) combination(s) were detected in Weekly Sales. They remain included in totals; review the Duplicate Records list if unintended.`
    );
  }
  if (impactNotes.length === 0) {
    impactNotes.push('All uploaded records passed validation and joined cleanly on Store ID with zero missing-key exclusions.');
  }

  return {
    records,
    matchedRowCount,
    unmatchedRowCount,
    unmatchedStoreIds: Array.from(unmatchedSet).sort(),
    duplicateMasterStoreIds: storeParse.quality.duplicateExamples,
    duplicateSalesKeysCount: salesParse.quality.duplicateCount,
    duplicateSalesKeyExamples: salesParse.quality.duplicateExamples,
    totalSalesUploadedRows: salesParse.totalRows,
    totalStoreUploadedRows: storeParse.totalRows,
    validSalesRows: sales.length,
    validStoreRows: stores.length,
    invalidSalesRows: salesParse.quality.invalidRecords,
    invalidStoreRows: storeParse.quality.invalidRecords,
    impactNotes,
  };
}

function matchesExcept(
  r: EnrichedSalesRecord,
  filters: FilterState,
  excludeKey: keyof FilterState | null
): boolean {
  if (excludeKey !== 'weeks' && filters.weeks.length > 0 && !filters.weeks.includes(r.week)) return false;
  if (excludeKey !== 'regions' && filters.regions.length > 0 && !filters.regions.includes(r.region)) return false;
  if (excludeKey !== 'stores' && filters.stores.length > 0 && !filters.stores.includes(r.storeId)) return false;
  if (excludeKey !== 'cities' && filters.cities.length > 0 && !filters.cities.includes(r.city)) return false;
  if (excludeKey !== 'storeFormats' && filters.storeFormats.length > 0 && !filters.storeFormats.includes(r.storeFormat)) return false;
  if (excludeKey !== 'categories' && filters.categories.length > 0 && !filters.categories.includes(r.category)) return false;
  return true;
}

export function getCrossFilteredOptions(
  records: EnrichedSalesRecord[],
  filters: FilterState
): FilterOptions {
  const weekMap = new Map<string, number>();
  const regions = new Set<string>();
  const storeMap = new Map<string, string>();
  const cities = new Set<string>();
  const storeFormats = new Set<string>();
  const categories = new Set<string>();

  for (const r of records) {
    if (matchesExcept(r, filters, 'weeks') && !weekMap.has(r.week)) {
      weekMap.set(r.week, r.weekSortKey);
    }
    if (matchesExcept(r, filters, 'regions')) regions.add(r.region);
    if (matchesExcept(r, filters, 'stores')) storeMap.set(r.storeId, `${r.storeName} (${r.storeId})`);
    if (matchesExcept(r, filters, 'cities')) cities.add(r.city);
    if (matchesExcept(r, filters, 'storeFormats')) storeFormats.add(r.storeFormat);
    if (matchesExcept(r, filters, 'categories')) categories.add(r.category);
  }

  return {
    weeks: Array.from(weekMap.entries())
      .sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))
      .map(([w]) => w),
    regions: Array.from(regions).sort(),
    stores: Array.from(storeMap.entries())
      .map(([id, label]) => ({ id, label }))
      .sort((a, b) => a.label.localeCompare(b.label)),
    cities: Array.from(cities).sort(),
    storeFormats: Array.from(storeFormats).sort(),
    categories: Array.from(categories).sort(),
  };
}

export function pruneConflictingFilters(
  records: EnrichedSalesRecord[],
  nextFilters: FilterState
): FilterState {
  const opts = getCrossFilteredOptions(records, nextFilters);
  const validWeeks = new Set(opts.weeks);
  const validRegions = new Set(opts.regions);
  const validStores = new Set(opts.stores.map((s) => s.id));
  const validCities = new Set(opts.cities);
  const validFormats = new Set(opts.storeFormats);
  const validCats = new Set(opts.categories);

  return {
    weeks: nextFilters.weeks.filter((w) => validWeeks.has(w)),
    regions: nextFilters.regions.filter((r) => validRegions.has(r)),
    stores: nextFilters.stores.filter((s) => validStores.has(s)),
    cities: nextFilters.cities.filter((c) => validCities.has(c)),
    storeFormats: nextFilters.storeFormats.filter((f) => validFormats.has(f)),
    categories: nextFilters.categories.filter((c) => validCats.has(c)),
  };
}

export function applyFilters(
  records: EnrichedSalesRecord[],
  filters: FilterState
): EnrichedSalesRecord[] {
  return records.filter((r) => matchesExcept(r, filters, null));
}

function resolveGrossSales(rec: EnrichedSalesRecord): number {
  if (rec.grossSales !== null && rec.grossSales >= rec.netSales) {
    return rec.grossSales;
  }
  return rec.netSales + (rec.discountAmount ?? 0);
}

export function computeWeeklyTrend(records: EnrichedSalesRecord[]): WeeklyTrendPoint[] {
  const map = new Map<
    string,
    {
      weekSortKey: number;
      netSales: number;
      salesTarget: number;
      transactions: number;
      returnAmount: number;
      discountAmount: number;
      grossSales: number;
      hasDiscount: boolean;
      hasReturn: boolean;
      stockoutCount: number;
    }
  >();

  for (const r of records) {
    const existing = map.get(r.week) || {
      weekSortKey: r.weekSortKey,
      netSales: 0,
      salesTarget: 0,
      transactions: 0,
      returnAmount: 0,
      discountAmount: 0,
      grossSales: 0,
      hasDiscount: false,
      hasReturn: false,
      stockoutCount: 0,
    };
    existing.netSales += r.netSales;
    existing.salesTarget += r.salesTarget ?? 0;
    existing.transactions += r.transactions ?? 0;
    if (r.returnAmount !== null) {
      existing.returnAmount += r.returnAmount;
      existing.hasReturn = true;
    }
    if (r.discountAmount !== null) {
      existing.discountAmount += r.discountAmount;
      existing.hasDiscount = true;
    }
    existing.grossSales += resolveGrossSales(r);
    if (r.hasStockoutIndicator) existing.stockoutCount += 1;
    map.set(r.week, existing);
  }

  const sorted = Array.from(map.entries())
    .map(([week, agg]) => ({
      week,
      weekSortKey: agg.weekSortKey,
      netSales: agg.netSales,
      salesTarget: agg.salesTarget,
      achievementPct: agg.salesTarget > 0 ? safePct(agg.netSales, agg.salesTarget) : null,
      variance: agg.netSales - agg.salesTarget,
      wowChangePct: null as number | null,
      transactions: agg.transactions,
      returnRatePct: agg.hasReturn ? safePct(agg.returnAmount, agg.netSales) : null,
      discountRatePct: agg.hasDiscount ? safePct(agg.discountAmount, agg.grossSales) : null,
      stockoutCount: agg.stockoutCount,
    }))
    .sort((a, b) => a.weekSortKey - b.weekSortKey || a.week.localeCompare(b.week));

  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1].netSales;
    if (prev > 0) {
      sorted[i].wowChangePct = ((sorted[i].netSales - prev) / prev) * 100;
    }
  }

  return sorted;
}

export function computeKPIs(
  records: EnrichedSalesRecord[],
  weeklyTrend: WeeklyTrendPoint[]
): DashboardKPIs {
  let totalNetSales = 0;
  let totalSalesTarget = 0;
  let totalTransactions = 0;
  let totalReturnAmount = 0;
  let totalDiscountAmount = 0;
  let totalGrossSales = 0;
  const storeSet = new Set<string>();

  let hasTargetData = false;
  let hasTransactionData = false;
  let hasReturnData = false;
  let hasDiscountData = false;
  let hasGrossSalesData = false;
  let hasStockoutData = false;

  for (const r of records) {
    totalNetSales += r.netSales;
    if (r.salesTarget !== null) {
      totalSalesTarget += r.salesTarget;
      if (r.salesTarget > 0) hasTargetData = true;
    }
    if (r.transactions !== null) {
      totalTransactions += r.transactions;
      if (r.transactions > 0) hasTransactionData = true;
    }
    if (r.returnAmount !== null) {
      totalReturnAmount += r.returnAmount;
      hasReturnData = true;
    }
    if (r.discountAmount !== null) {
      totalDiscountAmount += r.discountAmount;
      hasDiscountData = true;
    }
    if (r.grossSales !== null) {
      hasGrossSalesData = true;
    }
    totalGrossSales += resolveGrossSales(r);
    storeSet.add(r.normalizedStoreId);

    if (
      r.stockoutDays !== null ||
      r.stockoutEvents !== null ||
      r.stockoutFlag !== null ||
      r.stockoutRiskRaw !== null ||
      r.stockoutRateRaw !== null ||
      (r.endingInventory !== null && (r.reorderPoint !== null || r.endingInventory === 0))
    ) {
      hasStockoutData = true;
    }
  }

  let salesTrendDeltaPct: number | null = null;
  let latestWeekLabel: string | null = null;
  let priorWeekLabel: string | null = null;
  if (weeklyTrend.length >= 2) {
    const latest = weeklyTrend[weeklyTrend.length - 1];
    const prior = weeklyTrend[weeklyTrend.length - 2];
    latestWeekLabel = latest.week;
    priorWeekLabel = prior.week;
    if (prior.netSales > 0) {
      salesTrendDeltaPct = ((latest.netSales - prior.netSales) / prior.netSales) * 100;
    }
  }

  return {
    totalNetSales,
    totalSalesTarget,
    targetAchievementPct: hasTargetData ? safePct(totalNetSales, totalSalesTarget) : null,
    salesTrendDeltaPct,
    latestWeekLabel,
    priorWeekLabel,
    totalTransactions,
    averageTransactionValue: hasTransactionData ? safeDivide(totalNetSales, totalTransactions) : null,
    totalReturnAmount,
    returnRatePct: hasReturnData ? safePct(totalReturnAmount, totalNetSales) : null,
    totalDiscountAmount,
    totalGrossSales,
    discountRatePct: hasDiscountData ? safePct(totalDiscountAmount, totalGrossSales) : null,
    activeStoreCount: storeSet.size,
    recordCount: records.length,
    hasTargetData,
    hasTransactionData,
    hasReturnData,
    hasDiscountData,
    hasGrossSalesData,
    hasStockoutData,
  };
}

export function computeRegionPerformance(records: EnrichedSalesRecord[]): RegionPerformance[] {
  const totalSalesAll = records.reduce((sum, r) => sum + r.netSales, 0);
  const map = new Map<
    string,
    {
      netSales: number;
      salesTarget: number;
      hasTarget: boolean;
      transactions: number;
      hasTxns: boolean;
      returnAmount: number;
      hasReturn: boolean;
      discountAmount: number;
      hasDiscount: boolean;
      grossSales: number;
      stores: Set<string>;
      stockoutRecords: number;
      totalRecords: number;
    }
  >();

  for (const r of records) {
    const existing = map.get(r.region) || {
      netSales: 0,
      salesTarget: 0,
      hasTarget: false,
      transactions: 0,
      hasTxns: false,
      returnAmount: 0,
      hasReturn: false,
      discountAmount: 0,
      hasDiscount: false,
      grossSales: 0,
      stores: new Set<string>(),
      stockoutRecords: 0,
      totalRecords: 0,
    };
    existing.netSales += r.netSales;
    if (r.salesTarget !== null) {
      existing.salesTarget += r.salesTarget;
      if (r.salesTarget > 0) existing.hasTarget = true;
    }
    if (r.transactions !== null) {
      existing.transactions += r.transactions;
      if (r.transactions > 0) existing.hasTxns = true;
    }
    if (r.returnAmount !== null) {
      existing.returnAmount += r.returnAmount;
      existing.hasReturn = true;
    }
    if (r.discountAmount !== null) {
      existing.discountAmount += r.discountAmount;
      existing.hasDiscount = true;
    }
    existing.grossSales += resolveGrossSales(r);
    existing.stores.add(r.normalizedStoreId);
    existing.totalRecords += 1;
    if (r.hasStockoutIndicator) existing.stockoutRecords += 1;
    map.set(r.region, existing);
  }

  return Array.from(map.entries())
    .map(([region, agg]) => ({
      region,
      netSales: agg.netSales,
      salesSharePct: safePct(agg.netSales, totalSalesAll) ?? 0,
      salesTarget: agg.salesTarget,
      achievementPct: agg.hasTarget ? safePct(agg.netSales, agg.salesTarget) : null,
      variance: agg.netSales - agg.salesTarget,
      transactions: agg.transactions,
      atv: agg.hasTxns ? safeDivide(agg.netSales, agg.transactions) : null,
      returnAmount: agg.returnAmount,
      returnRatePct: agg.hasReturn ? safePct(agg.returnAmount, agg.netSales) : null,
      discountAmount: agg.discountAmount,
      discountRatePct: agg.hasDiscount ? safePct(agg.discountAmount, agg.grossSales) : null,
      storeCount: agg.stores.size,
      stockoutRatePct: safePct(agg.stockoutRecords, agg.totalRecords) ?? 0,
    }))
    .sort((a, b) => b.netSales - a.netSales);
}

export function computeCategoryPerformance(records: EnrichedSalesRecord[]): CategoryPerformance[] {
  const totalSalesAll = records.reduce((acc, r) => acc + r.netSales, 0);
  const map = new Map<
    string,
    {
      netSales: number;
      salesTarget: number;
      hasTarget: boolean;
      returnAmount: number;
      hasReturn: boolean;
      discountAmount: number;
      hasDiscount: boolean;
      grossSales: number;
      transactions: number;
      stockoutEvents: number;
      stockoutRecords: number;
      totalRecords: number;
    }
  >();

  for (const r of records) {
    const existing = map.get(r.category) || {
      netSales: 0,
      salesTarget: 0,
      hasTarget: false,
      returnAmount: 0,
      hasReturn: false,
      discountAmount: 0,
      hasDiscount: false,
      grossSales: 0,
      transactions: 0,
      stockoutEvents: 0,
      stockoutRecords: 0,
      totalRecords: 0,
    };
    existing.netSales += r.netSales;
    if (r.salesTarget !== null) {
      existing.salesTarget += r.salesTarget;
      if (r.salesTarget > 0) existing.hasTarget = true;
    }
    if (r.returnAmount !== null) {
      existing.returnAmount += r.returnAmount;
      existing.hasReturn = true;
    }
    if (r.discountAmount !== null) {
      existing.discountAmount += r.discountAmount;
      existing.hasDiscount = true;
    }
    existing.grossSales += resolveGrossSales(r);
    existing.transactions += r.transactions ?? 0;
    existing.stockoutEvents += (r.stockoutEvents ?? 0) > 0 ? r.stockoutEvents! : r.hasStockoutIndicator ? 1 : 0;
    if (r.hasStockoutIndicator) existing.stockoutRecords += 1;
    existing.totalRecords += 1;
    map.set(r.category, existing);
  }

  return Array.from(map.entries())
    .map(([category, agg]) => ({
      category,
      netSales: agg.netSales,
      salesSharePct: safePct(agg.netSales, totalSalesAll) ?? 0,
      salesTarget: agg.salesTarget,
      achievementPct: agg.hasTarget ? safePct(agg.netSales, agg.salesTarget) : null,
      returnAmount: agg.returnAmount,
      returnRatePct: agg.hasReturn ? safePct(agg.returnAmount, agg.netSales) : null,
      discountAmount: agg.discountAmount,
      discountRatePct: agg.hasDiscount ? safePct(agg.discountAmount, agg.grossSales) : null,
      transactions: agg.transactions,
      stockoutEvents: agg.stockoutEvents,
      stockoutIncidencePct: safePct(agg.stockoutRecords, agg.totalRecords) ?? 0,
    }))
    .sort((a, b) => b.netSales - a.netSales);
}

export function computeStorePerformance(records: EnrichedSalesRecord[]): StorePerformance[] {
  const map = new Map<
    string,
    {
      storeId: string;
      storeName: string;
      region: string;
      city: string;
      storeFormat: string;
      netSales: number;
      salesTarget: number;
      hasTarget: boolean;
      transactions: number;
      hasTxns: boolean;
      returnAmount: number;
      hasReturn: boolean;
      discountAmount: number;
      hasDiscount: boolean;
      grossSales: number;
      stockoutDays: number;
      stockoutEvents: number;
      stockoutRecords: number;
      lowInvRecords: number;
      invRecords: number;
      explicitRates: number[];
      explicitHighCount: number;
      explicitMedCount: number;
      recordCount: number;
    }
  >();

  for (const r of records) {
    const existing = map.get(r.normalizedStoreId) || {
      storeId: r.storeId,
      storeName: r.storeName,
      region: r.region,
      city: r.city,
      storeFormat: r.storeFormat,
      netSales: 0,
      salesTarget: 0,
      hasTarget: false,
      transactions: 0,
      hasTxns: false,
      returnAmount: 0,
      hasReturn: false,
      discountAmount: 0,
      hasDiscount: false,
      grossSales: 0,
      stockoutDays: 0,
      stockoutEvents: 0,
      stockoutRecords: 0,
      lowInvRecords: 0,
      invRecords: 0,
      explicitRates: [],
      explicitHighCount: 0,
      explicitMedCount: 0,
      recordCount: 0,
    };

    existing.netSales += r.netSales;
    if (r.salesTarget !== null) {
      existing.salesTarget += r.salesTarget;
      if (r.salesTarget > 0) existing.hasTarget = true;
    }
    if (r.transactions !== null) {
      existing.transactions += r.transactions;
      if (r.transactions > 0) existing.hasTxns = true;
    }
    if (r.returnAmount !== null) {
      existing.returnAmount += r.returnAmount;
      existing.hasReturn = true;
    }
    if (r.discountAmount !== null) {
      existing.discountAmount += r.discountAmount;
      existing.hasDiscount = true;
    }
    existing.grossSales += resolveGrossSales(r);
    existing.stockoutDays += r.stockoutDays ?? 0;
    existing.stockoutEvents += (r.stockoutEvents ?? 0) > 0 ? r.stockoutEvents! : r.stockoutFlag ? 1 : 0;
    if (r.hasStockoutIndicator) existing.stockoutRecords += 1;
    if (r.endingInventory !== null) {
      existing.invRecords += 1;
      if (isLowInventory(r)) existing.lowInvRecords += 1;
    }
    if (r.stockoutRateRaw !== null) existing.explicitRates.push(r.stockoutRateRaw);
    if (r.stockoutRiskRaw) {
      if (/high|critical|severe/i.test(r.stockoutRiskRaw)) existing.explicitHighCount += 1;
      else if (/med|mod/i.test(r.stockoutRiskRaw)) existing.explicitMedCount += 1;
    }
    existing.recordCount += 1;
    map.set(r.normalizedStoreId, existing);
  }

  return Array.from(map.values())
    .map((agg) => {
      const stockoutIncidencePct = safePct(agg.stockoutRecords, agg.recordCount) ?? 0;
      const lowInventorySharePct = safePct(agg.lowInvRecords, agg.invRecords) ?? 0;
      const avgDaysPerRec = agg.recordCount > 0 ? agg.stockoutDays / agg.recordCount : 0;
      const avgExplicitRate =
        agg.explicitRates.length > 0
          ? agg.explicitRates.reduce((a, b) => a + b, 0) / agg.explicitRates.length
          : 0;

      let riskScore = 0;
      if (agg.explicitRates.length > 0) {
        riskScore = Math.min(100, avgExplicitRate * 3.5);
      }
      riskScore = Math.max(
        riskScore,
        Math.min(100, stockoutIncidencePct * 0.7 + avgDaysPerRec * 18 + lowInventorySharePct * 0.3)
      );
      if (agg.explicitHighCount > 0) {
        riskScore = Math.max(riskScore, 60 + Math.min(40, (agg.explicitHighCount / agg.recordCount) * 40));
      } else if (agg.explicitMedCount > 0) {
        riskScore = Math.max(riskScore, 30);
      }
      riskScore = Math.round(riskScore * 10) / 10;

      let riskTier: StockoutRiskTier = 'Low';
      if (riskScore >= 40 || stockoutIncidencePct >= 35 || avgDaysPerRec >= 1.8) {
        riskTier = 'High';
      } else if (riskScore >= 15 || stockoutIncidencePct >= 12 || agg.stockoutDays > 0 || agg.stockoutEvents > 0) {
        riskTier = 'Moderate';
      }

      return {
        storeId: agg.storeId,
        storeName: agg.storeName,
        region: agg.region,
        city: agg.city,
        storeFormat: agg.storeFormat,
        netSales: agg.netSales,
        salesTarget: agg.salesTarget,
        variance: agg.netSales - agg.salesTarget,
        achievementPct: agg.hasTarget ? safePct(agg.netSales, agg.salesTarget) : null,
        transactions: agg.transactions,
        atv: agg.hasTxns ? safeDivide(agg.netSales, agg.transactions) : null,
        returnAmount: agg.returnAmount,
        returnRatePct: agg.hasReturn ? safePct(agg.returnAmount, agg.netSales) : null,
        discountAmount: agg.discountAmount,
        discountRatePct: agg.hasDiscount ? safePct(agg.discountAmount, agg.grossSales) : null,
        stockoutDays: agg.stockoutDays,
        stockoutEvents: agg.stockoutEvents,
        stockoutIncidencePct,
        lowInventorySharePct,
        riskScore,
        riskTier,
        recordCount: agg.recordCount,
      };
    })
    .sort((a, b) => b.netSales - a.netSales);
}

export function computeBusinessInsights(
  kpis: DashboardKPIs,
  weeklyTrend: WeeklyTrendPoint[],
  regions: RegionPerformance[],
  categories: CategoryPerformance[],
  stores: StorePerformance[],
  currency: CurrencyInfo
): BusinessInsights {
  const validRegionsWithTarget = regions.filter((r) => r.achievementPct !== null);
  const bestRegionByAchievement =
    validRegionsWithTarget.length > 0
      ? [...validRegionsWithTarget].sort((a, b) => (b.achievementPct ?? 0) - (a.achievementPct ?? 0))[0]
      : regions[0] ?? null;

  const worstRegionByAchievement =
    validRegionsWithTarget.length > 0
      ? [...validRegionsWithTarget].sort((a, b) => (a.achievementPct ?? 0) - (b.achievementPct ?? 0))[0]
      : regions.length > 0
        ? [...regions].sort((a, b) => a.netSales - b.netSales)[0]
        : null;

  const topStore = stores.length > 0 ? stores[0] : null;
  const lowestStore = stores.length > 0 ? stores[stores.length - 1] : null;

  const storesMissingTargets = stores
    .filter((s) => s.salesTarget > 0 && s.achievementPct !== null && s.achievementPct < 100)
    .sort((a, b) => a.variance - b.variance);

  const highestReturnCategories = [...categories]
    .filter((c) => c.returnRatePct !== null)
    .sort((a, b) => (b.returnRatePct ?? 0) - (a.returnRatePct ?? 0));

  const decliningWeeks = weeklyTrend
    .filter((w) => w.wowChangePct !== null && w.wowChangePct < 0)
    .sort((a, b) => (a.wowChangePct ?? 0) - (b.wowChangePct ?? 0));

  const highDiscountCategories = [...categories]
    .filter((c) => c.discountRatePct !== null)
    .sort((a, b) => (b.discountRatePct ?? 0) - (a.discountRatePct ?? 0));

  const highStockoutStores = stores
    .filter((s) => s.riskTier === 'High')
    .sort((a, b) => b.riskScore - a.riskScore || b.stockoutDays - a.stockoutDays);

  const moderateStockoutStores = stores
    .filter((s) => s.riskTier === 'Moderate')
    .sort((a, b) => b.riskScore - a.riskScore);

  const structuredInsights: StructuredInsight[] = [];

  // 1. Best-performing region
  if (bestRegionByAchievement) {
    structuredInsights.push({
      id: 'best-region',
      topic: 'Best-Performing Region',
      severity: 'positive',
      observation: `${bestRegionByAchievement.region} leads regional performance in the active filter scope across ${bestRegionByAchievement.storeCount} store(s).`,
      supportingMetric: `Net Sales: ${formatMonetary(bestRegionByAchievement.netSales, currency)} (${bestRegionByAchievement.salesSharePct.toFixed(1)}% share)${
        bestRegionByAchievement.achievementPct !== null
          ? ` · Target Achievement: ${formatPercent(bestRegionByAchievement.achievementPct, 1)}`
          : ''
      }`,
      businessImplication: 'High conversion or strong regional merchandising alignment is driving consistent volume above peer regions.',
      suggestedAction: `Benchmark ${bestRegionByAchievement.region}'s product mix and inventory allocation cadence across lagging territories.`,
    });
  }

  // 2. Lowest-performing region
  if (worstRegionByAchievement && worstRegionByAchievement.region !== bestRegionByAchievement?.region) {
    structuredInsights.push({
      id: 'worst-region',
      topic: 'Lowest-Performing Region',
      severity: (worstRegionByAchievement.achievementPct ?? 100) < 90 ? 'critical' : 'warning',
      observation: `${worstRegionByAchievement.region} records the lowest regional performance across ${worstRegionByAchievement.storeCount} store(s).`,
      supportingMetric: `Net Sales: ${formatMonetary(worstRegionByAchievement.netSales, currency)}${
        worstRegionByAchievement.achievementPct !== null
          ? ` · Target Achievement: ${formatPercent(worstRegionByAchievement.achievementPct, 1)} (Variance: ${formatMonetary(worstRegionByAchievement.variance, currency)})`
          : ''
      }`,
      businessImplication: 'Regional under-delivery pulls down overall chain target attainment and signals local demand or execution gaps.',
      suggestedAction: `Conduct store-level traffic, assortment, and pricing reviews within ${worstRegionByAchievement.region} to isolate underperforming outlets.`,
    });
  }

  // 3. Top-performing store
  if (topStore) {
    structuredInsights.push({
      id: 'top-store',
      topic: 'Top-Performing Store',
      severity: 'positive',
      observation: `${topStore.storeName} (${topStore.storeId}) in ${topStore.region} / ${topStore.city} generated the highest net sales.`,
      supportingMetric: `Net Sales: ${formatMonetary(topStore.netSales, currency)}${
        topStore.achievementPct !== null ? ` · Target Achievement: ${formatPercent(topStore.achievementPct, 1)}` : ''
      }${topStore.atv !== null ? ` · ATV: ${formatMonetary(topStore.atv, currency, 2)}` : ''}`,
      businessImplication: 'Flagship or high-throughput execution demonstrates effective basket building and customer traffic.',
      suggestedAction: `Ensure high-velocity SKUs at ${topStore.storeName} maintain adequate safety stock to avoid lost sales.`,
    });
  }

  // 4. Lowest-performing store
  if (lowestStore && lowestStore.storeId !== topStore?.storeId) {
    structuredInsights.push({
      id: 'lowest-store',
      topic: 'Lowest-Performing Store',
      severity: (lowestStore.achievementPct ?? 100) < 90 ? 'critical' : 'warning',
      observation: `${lowestStore.storeName} (${lowestStore.storeId}) in ${lowestStore.region} / ${lowestStore.city} generated the lowest net sales volume.`,
      supportingMetric: `Net Sales: ${formatMonetary(lowestStore.netSales, currency)}${
        lowestStore.achievementPct !== null ? ` · Target Achievement: ${formatPercent(lowestStore.achievementPct, 1)}` : ''
      }${lowestStore.atv !== null ? ` · ATV: ${formatMonetary(lowestStore.atv, currency, 2)}` : ''}`,
      businessImplication: 'Sustained low sales volume reduces store-level fixed-cost leverage and regional contribution.',
      suggestedAction: `Review footfall conversion, local promotions, and store format fit for ${lowestStore.storeName}.`,
    });
  }

  // 5. Stores missing their sales targets
  if (kpis.hasTargetData) {
    if (storesMissingTargets.length > 0) {
      const totalShortfall = storesMissingTargets.reduce((sum, s) => sum + Math.abs(s.variance), 0);
      const worstMiss = storesMissingTargets[0];
      structuredInsights.push({
        id: 'missing-targets',
        topic: 'Stores Missing Sales Targets',
        severity: 'critical',
        observation: `${storesMissingTargets.length} of ${stores.length} store(s) are below 100% target achievement; ${worstMiss.storeName} has the largest shortfall.`,
        supportingMetric: `Cumulative Shortfall: ${formatMonetary(totalShortfall, currency)} · Largest Gap: ${worstMiss.storeName} at ${formatPercent(worstMiss.achievementPct, 1)} (-${formatCompactMonetary(Math.abs(worstMiss.variance), currency)})`,
        businessImplication: 'Target misses concentrated in these stores prevent the overall chain from hitting revenue plans.',
        suggestedAction: `Deploy targeted recovery plans for the bottom ${Math.min(5, storesMissingTargets.length)} stores missing quota, starting with ${worstMiss.storeName}.`,
      });
    } else if (stores.length > 0) {
      structuredInsights.push({
        id: 'missing-targets',
        topic: 'Stores Missing Sales Targets',
        severity: 'positive',
        observation: `All ${stores.length} active store(s) in the current filter selection met or exceeded their sales targets.`,
        supportingMetric: `Overall Target Achievement: ${formatPercent(kpis.targetAchievementPct, 1)}`,
        businessImplication: 'Strong execution across all filtered outlets supports predictable revenue pacing.',
        suggestedAction: 'Maintain current store targets and monitor inventory replenishment to sustain momentum.',
      });
    }
  }

  // 6. Product categories with highest return rates
  if (kpis.hasReturnData && highestReturnCategories.length > 0) {
    const topRet = highestReturnCategories[0];
    structuredInsights.push({
      id: 'highest-returns',
      topic: 'Highest-Return Product Categories',
      severity: (topRet.returnRatePct ?? 0) >= 6 ? 'critical' : (topRet.returnRatePct ?? 0) >= 3.5 ? 'warning' : 'neutral',
      observation: `${topRet.category} exhibits the highest product return rate among active categories.`,
      supportingMetric: `Return Rate: ${formatPercent(topRet.returnRatePct, 2)} (${formatMonetary(topRet.returnAmount, currency)} returned on ${formatMonetary(topRet.netSales, currency)} net sales vs. ${formatPercent(kpis.returnRatePct, 2)} chain average)`,
      businessImplication: 'Elevated category returns erode net realized revenue and increase reverse-logistics handling costs.',
      suggestedAction: `Audit product quality, sizing accuracy, and customer return reasons in ${topRet.category}.`,
    });
  }

  // 7. Weeks showing sales decline
  if (weeklyTrend.length >= 2) {
    if (decliningWeeks.length > 0) {
      const steepest = decliningWeeks[0];
      structuredInsights.push({
        id: 'weekly-decline',
        topic: 'Weeks Showing Sales Decline',
        severity: (steepest.wowChangePct ?? 0) <= -10 ? 'critical' : 'warning',
        observation: `${decliningWeeks.length} week(s) recorded a week-over-week net sales decline; steepest drop occurred in ${steepest.week}.`,
        supportingMetric: `${steepest.week}: ${formatPercent(steepest.wowChangePct, 1)} WoW (${formatMonetary(steepest.netSales, currency)} net sales)`,
        businessImplication: 'Sequential weekly dips indicate post-promotion normalization, seasonal softness, or stock availability constraints.',
        suggestedAction: `Inspect store-level traffic, discount timing, and stockout events during ${steepest.week} to prevent recurring dips.`,
      });
    } else {
      structuredInsights.push({
        id: 'weekly-decline',
        topic: 'Weeks Showing Sales Decline',
        severity: 'positive',
        observation: 'No week-over-week net sales declines were observed across the selected timeline.',
        supportingMetric: `Positive or flat weekly trajectory across ${weeklyTrend.length} weeks`,
        businessImplication: 'Consistent sequential growth indicates stable customer demand.',
        suggestedAction: 'Continue monitoring weekly pacing against promotional calendars.',
      });
    }
  }

  // 8. High-discount categories
  if (kpis.hasDiscountData && highDiscountCategories.length > 0) {
    const topDisc = highDiscountCategories[0];
    structuredInsights.push({
      id: 'high-discounts',
      topic: 'High-Discount Categories',
      severity: (topDisc.discountRatePct ?? 0) >= 15 ? 'warning' : 'neutral',
      observation: `${topDisc.category} carries the highest promotional discount rate across all filtered categories.`,
      supportingMetric: `Discount Rate: ${formatPercent(topDisc.discountRatePct, 2)} (${formatMonetary(topDisc.discountAmount, currency)} discounted vs. ${formatPercent(kpis.discountRatePct, 2)} chain average)`,
      businessImplication: 'Heavy markdown dependency compresses gross margin if not offset by incremental transaction volume.',
      suggestedAction: `Evaluate promotional elasticity in ${topDisc.category} and tighten markdown approvals on full-margin items.`,
    });
  }

  // 9. Potential stockout risks
  if (kpis.hasStockoutData) {
    if (highStockoutStores.length > 0) {
      const topOos = highStockoutStores[0];
      const exposure = highStockoutStores.reduce((sum, s) => sum + s.netSales, 0);
      structuredInsights.push({
        id: 'stockout-risks',
        topic: 'Potential Stockout Risks',
        severity: 'critical',
        observation: `${highStockoutStores.length} store(s) are classified as High stockout risk (${moderateStockoutStores.length} additional Moderate risk), led by ${topOos.storeName}.`,
        supportingMetric: `${topOos.storeName}: Risk Score ${topOos.riskScore.toFixed(0)}/100 · ${formatPercent(topOos.stockoutIncidencePct, 1)} stockout incidence · ${formatCompactMonetary(exposure, currency)} revenue at high-risk stores`,
        businessImplication: 'Frequent stockouts cap revenue potential, lower target achievement, and risk permanent customer defection.',
        suggestedAction: `Increase safety stock thresholds and expedite replenishment orders for ${highStockoutStores.slice(0, 3).map((s) => s.storeName).join(', ')}.`,
      });
    } else {
      structuredInsights.push({
        id: 'stockout-risks',
        topic: 'Potential Stockout Risks',
        severity: moderateStockoutStores.length > 0 ? 'warning' : 'positive',
        observation:
          moderateStockoutStores.length > 0
            ? `Zero stores are in High stockout risk, though ${moderateStockoutStores.length} store(s) show Moderate stockout indicators.`
            : 'Inventory levels and stockout indicators remain healthy across all filtered stores.',
        supportingMetric: `${highStockoutStores.length} high-risk · ${moderateStockoutStores.length} moderate-risk stores`,
        businessImplication: 'Controlled stockout rates preserve sales conversion and customer reliability.',
        suggestedAction:
          moderateStockoutStores.length > 0
            ? `Monitor replenishment lead times for ${moderateStockoutStores.slice(0, 3).map((s) => s.storeName).join(', ')}.`
            : 'Maintain current reorder points and weekly stock audits.',
      });
    }
  } else {
    structuredInsights.push({
      id: 'stockout-risks',
      topic: 'Potential Stockout Risks',
      severity: 'neutral',
      observation: 'Stockout analysis unavailable because the uploaded dataset lacks sufficient inventory or stockout fields.',
      supportingMetric: 'No stockout days, stockout flags, or inventory vs. reorder thresholds detected',
      businessImplication: 'Inventory-driven lost sales cannot be quantified without stockout or on-hand inventory data.',
      suggestedAction: 'Include Stockout Days, Stockout Flag, or Ending Inventory and Reorder Point columns in future uploads.',
    });
  }

  return {
    bestRegionByAchievement,
    worstRegionByAchievement,
    topStore,
    lowestStore,
    storesMissingTargets,
    highestReturnCategories,
    decliningWeeks,
    highDiscountCategories,
    highStockoutStores,
    moderateStockoutStores,
    structuredInsights,
  };
}
