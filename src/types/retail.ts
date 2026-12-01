export interface CurrencyInfo {
  symbol: string | null; // e.g. '$', '€', '£', '₹', or null if dataset specifies none
  code: string | null;
  source: string;
}

export interface StoreMasterRecord {
  rowIndex: number;
  storeId: string;
  normalizedStoreId: string;
  storeName: string;
  region: string;
  city: string;
  storeFormat: string;
  weeklyTargetFromMaster: number | null;
}

export interface WeeklySalesRecord {
  rowIndex: number;
  storeId: string;
  normalizedStoreId: string;
  week: string;
  weekSortKey: number;
  category: string;
  netSales: number;
  grossSales: number | null;
  salesTarget: number | null;
  transactions: number | null;
  returnAmount: number | null;
  discountAmount: number | null;
  stockoutDays: number | null;
  stockoutEvents: number | null;
  stockoutFlag: boolean | null;
  stockoutRiskRaw: string | null;
  stockoutRateRaw: number | null;
  endingInventory: number | null;
  reorderPoint: number | null;
  unitsSold: number | null;
}

export interface EnrichedSalesRecord extends WeeklySalesRecord {
  storeName: string;
  region: string;
  city: string;
  storeFormat: string;
  isMatchedStore: boolean;
  hasStockoutIndicator: boolean;
}

export interface InvalidRowDetail {
  rowIndex: number;
  reason: string;
  rawSummary: string;
}

export interface ColumnMissingStat {
  column: string;
  missingCount: number;
  totalRows: number;
}

export interface DataQualityReport {
  totalUploadedRows: number;
  validRecords: number;
  invalidRecords: number;
  invalidRows: InvalidRowDetail[];
  missingValuesByColumn: ColumnMissingStat[];
  totalMissingCells: number;
  duplicateCount: number;
  duplicateExamples: string[];
  warnings: string[];
}

export interface ParseResult<T> {
  success: boolean;
  fileName: string;
  sheetName: string;
  records: T[];
  totalRows: number;
  columnCount: number;
  detectedColumns: string[];
  mappedColumns: Record<string, string>;
  missingRequiredColumns: string[];
  currency: CurrencyInfo;
  quality: DataQualityReport;
  errors: string[];
  warnings: string[];
}

export interface JoinResult {
  records: EnrichedSalesRecord[];
  matchedRowCount: number;
  unmatchedRowCount: number;
  unmatchedStoreIds: string[];
  duplicateMasterStoreIds: string[];
  duplicateSalesKeysCount: number;
  duplicateSalesKeyExamples: string[];
  totalSalesUploadedRows: number;
  totalStoreUploadedRows: number;
  validSalesRows: number;
  validStoreRows: number;
  invalidSalesRows: number;
  invalidStoreRows: number;
  impactNotes: string[];
}

export interface FilterState {
  weeks: string[];
  regions: string[];
  stores: string[];
  cities: string[];
  storeFormats: string[];
  categories: string[];
}

export interface FilterOptions {
  weeks: string[];
  regions: string[];
  stores: { id: string; label: string }[];
  cities: string[];
  storeFormats: string[];
  categories: string[];
}

export interface DashboardKPIs {
  totalNetSales: number;
  totalSalesTarget: number;
  targetAchievementPct: number | null;
  salesTrendDeltaPct: number | null;
  latestWeekLabel: string | null;
  priorWeekLabel: string | null;
  totalTransactions: number;
  averageTransactionValue: number | null;
  totalReturnAmount: number;
  returnRatePct: number | null;
  totalDiscountAmount: number;
  totalGrossSales: number;
  discountRatePct: number | null;
  activeStoreCount: number;
  recordCount: number;
  hasTargetData: boolean;
  hasTransactionData: boolean;
  hasReturnData: boolean;
  hasDiscountData: boolean;
  hasGrossSalesData: boolean;
  hasStockoutData: boolean;
}

export interface WeeklyTrendPoint {
  week: string;
  weekSortKey: number;
  netSales: number;
  salesTarget: number;
  achievementPct: number | null;
  variance: number;
  wowChangePct: number | null;
  transactions: number;
  returnRatePct: number | null;
  discountRatePct: number | null;
  stockoutCount: number;
}

export interface RegionPerformance {
  region: string;
  netSales: number;
  salesSharePct: number;
  salesTarget: number;
  achievementPct: number | null;
  variance: number;
  transactions: number;
  atv: number | null;
  returnAmount: number;
  returnRatePct: number | null;
  discountAmount: number;
  discountRatePct: number | null;
  storeCount: number;
  stockoutRatePct: number;
}

export interface CategoryPerformance {
  category: string;
  netSales: number;
  salesSharePct: number;
  salesTarget: number;
  achievementPct: number | null;
  returnAmount: number;
  returnRatePct: number | null;
  discountAmount: number;
  discountRatePct: number | null;
  transactions: number;
  stockoutEvents: number;
  stockoutIncidencePct: number;
}

export type StockoutRiskTier = 'High' | 'Moderate' | 'Low';

export interface StorePerformance {
  storeId: string;
  storeName: string;
  region: string;
  city: string;
  storeFormat: string;
  netSales: number;
  salesTarget: number;
  variance: number;
  achievementPct: number | null;
  transactions: number;
  atv: number | null;
  returnAmount: number;
  returnRatePct: number | null;
  discountAmount: number;
  discountRatePct: number | null;
  stockoutDays: number;
  stockoutEvents: number;
  stockoutIncidencePct: number;
  lowInventorySharePct: number;
  riskScore: number;
  riskTier: StockoutRiskTier;
  recordCount: number;
}

export interface StructuredInsight {
  id: string;
  topic: string;
  severity: 'positive' | 'warning' | 'critical' | 'neutral';
  observation: string;
  supportingMetric: string;
  businessImplication: string;
  suggestedAction: string;
}

export interface BusinessInsights {
  bestRegionByAchievement: RegionPerformance | null;
  worstRegionByAchievement: RegionPerformance | null;
  topStore: StorePerformance | null;
  lowestStore: StorePerformance | null;
  storesMissingTargets: StorePerformance[];
  highestReturnCategories: CategoryPerformance[];
  decliningWeeks: WeeklyTrendPoint[];
  highDiscountCategories: CategoryPerformance[];
  highStockoutStores: StorePerformance[];
  moderateStockoutStores: StorePerformance[];
  structuredInsights: StructuredInsight[];
}
