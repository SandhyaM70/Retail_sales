import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Download,
  FileCheck2,
  LayoutDashboard,
  Lightbulb,
  MapPin,
  Menu,
  RotateCcw,
  Store,
  Tags,
  Upload,
  X,
} from 'lucide-react';
import { BusinessInsightsPanel } from './components/BusinessInsightsPanel';
import { CategoryPerformanceChart } from './components/charts/CategoryPerformanceChart';
import { SalesByRegionChart } from './components/charts/SalesByRegionChart';
import { StockoutRiskChart } from './components/charts/StockoutRiskChart';
import { StoreLeaderboard } from './components/charts/StoreLeaderboard';
import { WeeklySalesTrendChart } from './components/charts/WeeklySalesTrendChart';
import { DataQualityPanel } from './components/DataQualityPanel';
import { DataUploadPanel } from './components/DataUploadPanel';
import { ExportCenterPanel } from './components/ExportCenterPanel';
import { FilterBar } from './components/FilterBar';
import { KPICards } from './components/KPICards';
import {
  CategoryAnalysisView,
  RegionalAnalysisView,
  StorePerformanceView,
} from './components/SectionViews';
import {
  CurrencyInfo,
  FilterState,
  JoinResult,
  ParseResult,
  StoreMasterRecord,
  WeeklySalesRecord,
} from './types/retail';
import {
  applyFilters,
  computeBusinessInsights,
  computeCategoryPerformance,
  computeKPIs,
  computeRegionPerformance,
  computeStorePerformance,
  computeWeeklyTrend,
  getCrossFilteredOptions,
  joinSalesWithStores,
  pruneConflictingFilters,
} from './utils/analytics';
import { parseStoreMasterFile, parseWeeklySalesFile } from './utils/excelParser';
import { DEFAULT_NO_CURRENCY } from './utils/formatters';

type SectionId =
  | 'overview'
  | 'upload'
  | 'regional'
  | 'category'
  | 'stores'
  | 'insights'
  | 'quality'
  | 'export';

const EMPTY_FILTERS: FilterState = {
  weeks: [],
  regions: [],
  stores: [],
  cities: [],
  storeFormats: [],
  categories: [],
};

const NAV_ITEMS: {
  id: SectionId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  requiresData: boolean;
}[] = [
  { id: 'overview', label: 'Overview Dashboard', icon: LayoutDashboard, requiresData: true },
  { id: 'upload', label: 'Data Upload', icon: Upload, requiresData: false },
  { id: 'regional', label: 'Regional Analysis', icon: MapPin, requiresData: true },
  { id: 'category', label: 'Category Analysis', icon: Tags, requiresData: true },
  { id: 'stores', label: 'Store Performance', icon: Store, requiresData: true },
  { id: 'insights', label: 'Business Insights', icon: Lightbulb, requiresData: true },
  { id: 'quality', label: 'Data Quality', icon: FileCheck2, requiresData: true },
  { id: 'export', label: 'Export Center', icon: Download, requiresData: true },
];

export default function App() {
  const [activeSection, setActiveSection] = useState<SectionId>('upload');
  const [salesParse, setSalesParse] = useState<ParseResult<WeeklySalesRecord> | null>(null);
  const [storeParse, setStoreParse] = useState<ParseResult<StoreMasterRecord> | null>(null);
  const [joinResult, setJoinResult] = useState<JoinResult | null>(null);
  const [isProcessed, setIsProcessed] = useState(false);
  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const handleSalesUpload = async (file: File) => {
    const result = await parseWeeklySalesFile(file);
    setSalesParse(result);
    setIsProcessed(false);
    setJoinResult(null);
    setFilters(EMPTY_FILTERS);
  };

  const handleStoreUpload = async (file: File) => {
    const result = await parseStoreMasterFile(file);
    setStoreParse(result);
    setIsProcessed(false);
    setJoinResult(null);
    setFilters(EMPTY_FILTERS);
  };

  const handleProcessData = () => {
    if (!salesParse?.success || !storeParse?.success) return;
    const joined = joinSalesWithStores(salesParse, storeParse);
    setJoinResult(joined);
    setIsProcessed(true);
    setFilters(EMPTY_FILTERS);
    setActiveSection('overview');
  };

  const handleResetDashboard = () => {
    setSalesParse(null);
    setStoreParse(null);
    setJoinResult(null);
    setIsProcessed(false);
    setFilters(EMPTY_FILTERS);
    setActiveSection('upload');
    setMobileNavOpen(false);
  };

  const activeCurrency: CurrencyInfo = useMemo(() => {
    if (salesParse?.currency && (salesParse.currency.symbol || salesParse.currency.code)) {
      return salesParse.currency;
    }
    if (storeParse?.currency && (storeParse.currency.symbol || storeParse.currency.code)) {
      return storeParse.currency;
    }
    return DEFAULT_NO_CURRENCY;
  }, [salesParse, storeParse]);

  const filterOptions = useMemo(() => {
    if (!joinResult) {
      return {
        weeks: [],
        regions: [],
        stores: [],
        cities: [],
        storeFormats: [],
        categories: [],
      };
    }
    return getCrossFilteredOptions(joinResult.records, filters);
  }, [joinResult, filters]);

  const handleFiltersChange = (next: FilterState) => {
    if (!joinResult) {
      setFilters(next);
      return;
    }
    setFilters(pruneConflictingFilters(joinResult.records, next));
  };

  const toggleFilterValue = (key: keyof FilterState, value: string) => {
    const current = filters[key];
    const updated = current.includes(value)
      ? current.filter((v) => v !== value)
      : [...current, value];
    handleFiltersChange({ ...filters, [key]: updated });
  };

  const filteredRecords = useMemo(() => {
    if (!joinResult) return [];
    return applyFilters(joinResult.records, filters);
  }, [joinResult, filters]);

  const weeklyTrend = useMemo(() => computeWeeklyTrend(filteredRecords), [filteredRecords]);
  const kpis = useMemo(() => computeKPIs(filteredRecords, weeklyTrend), [filteredRecords, weeklyTrend]);
  const regionPerf = useMemo(() => computeRegionPerformance(filteredRecords), [filteredRecords]);
  const categoryPerf = useMemo(() => computeCategoryPerformance(filteredRecords), [filteredRecords]);
  const storePerf = useMemo(() => computeStorePerformance(filteredRecords), [filteredRecords]);
  const insights = useMemo(
    () => computeBusinessInsights(kpis, weeklyTrend, regionPerf, categoryPerf, storePerf, activeCurrency),
    [kpis, weeklyTrend, regionPerf, categoryPerf, storePerf, activeCurrency]
  );

  const showFilterBar =
    isProcessed &&
    joinResult !== null &&
    activeSection !== 'upload' &&
    activeSection !== 'quality';

  const sidebarNav = (
    <div className="flex flex-col h-full bg-[#0F294A] text-slate-100">
      <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-teal-600/20 border border-teal-500/30 flex items-center justify-center text-teal-300 shrink-0">
            <BarChart3 className="w-4 h-4" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-white whitespace-nowrap">
            Analytics Workspace
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden p-1.5 rounded-md text-slate-300 hover:bg-white/10"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Dashboard sections">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const disabled = item.requiresData && !isProcessed;
          const active = activeSection === item.id;

          return (
            <button
              key={item.id}
              type="button"
              disabled={disabled}
              onClick={() => {
                setActiveSection(item.id);
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors ${
                active
                  ? 'bg-teal-600 text-white'
                  : disabled
                    ? 'text-slate-400/50 cursor-not-allowed'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white cursor-pointer'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'upload' && isProcessed && (
                <CheckCircle2 className="w-3.5 h-3.5 text-teal-300 shrink-0" />
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10 space-y-3">
        {isProcessed && joinResult ? (
          <div className="text-[11px] text-slate-300 space-y-1 font-mono tabular-nums">
            <p className="text-slate-400">Active Dataset</p>
            <p className="truncate text-white">{salesParse?.fileName}</p>
            <p className="truncate text-slate-300">{storeParse?.fileName}</p>
            <p className="text-teal-300">
              {joinResult.validSalesRows.toLocaleString()} sales · {joinResult.validStoreRows} stores
            </p>
          </div>
        ) : (
          <p className="text-[11px] text-slate-400">
            Upload and process both Excel files to unlock analytics sections.
          </p>
        )}

        <button
          type="button"
          onClick={handleResetDashboard}
          disabled={!salesParse && !storeParse && !isProcessed}
          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-white/20 text-xs font-medium text-white hover:bg-white/10 transition-colors disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Dashboard</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar Contract: Brand wordmark — Nav links — Primary action */}
      <header className="sticky top-0 z-30 h-[57px] bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-8">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            className="lg:hidden p-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
            aria-label="Open navigation menu"
          >
            <Menu className="w-4 h-4" />
          </button>
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              if (isProcessed) setActiveSection('overview');
            }}
            className="text-base sm:text-lg font-bold tracking-tight text-[#0F294A] whitespace-nowrap shrink-0 font-display"
          >
            Retail Sales Intelligence
          </a>
        </div>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <button
            type="button"
            disabled={!isProcessed}
            onClick={() => setActiveSection('overview')}
            className={`whitespace-nowrap shrink-0 transition-colors ${
              activeSection === 'overview'
                ? 'text-[#0F294A] underline underline-offset-8 decoration-2 decoration-teal-600'
                : 'hover:text-slate-900'
            } disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed`}
          >
            Overview
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('upload')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeSection === 'upload'
                ? 'text-[#0F294A] underline underline-offset-8 decoration-2 decoration-teal-600'
                : 'hover:text-slate-900'
            }`}
          >
            Data Upload
          </button>
          <button
            type="button"
            disabled={!isProcessed}
            onClick={() => setActiveSection('insights')}
            className={`whitespace-nowrap shrink-0 transition-colors ${
              activeSection === 'insights'
                ? 'text-[#0F294A] underline underline-offset-8 decoration-2 decoration-teal-600'
                : 'hover:text-slate-900'
            } disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed`}
          >
            Insights
          </button>
          <button
            type="button"
            disabled={!isProcessed}
            onClick={() => setActiveSection('quality')}
            className={`whitespace-nowrap shrink-0 transition-colors ${
              activeSection === 'quality'
                ? 'text-[#0F294A] underline underline-offset-8 decoration-2 decoration-teal-600'
                : 'hover:text-slate-900'
            } disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed`}
          >
            Data Quality
          </button>
          <button
            type="button"
            disabled={!isProcessed}
            onClick={() => setActiveSection('export')}
            className={`whitespace-nowrap shrink-0 transition-colors ${
              activeSection === 'export'
                ? 'text-[#0F294A] underline underline-offset-8 decoration-2 decoration-teal-600'
                : 'hover:text-slate-900'
            } disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed`}
          >
            Export
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleResetDashboard}
            disabled={!salesParse && !storeParse && !isProcessed}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0F294A] rounded-lg hover:bg-[#1E3A8A] transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Dashboard</span>
          </button>
        </div>
      </header>

      <div className="flex-1 flex items-start">
        {/* Desktop Sidebar Navigation */}
        <aside className="hidden lg:block w-60 shrink-0 sticky top-[57px] h-[calc(100vh-57px)]">
          {sidebarNav}
        </aside>

        {/* Mobile Sidebar Drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-900/50"
              onClick={() => setMobileNavOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative w-64 max-w-[80vw] h-full z-10 shadow-xl">
              {sidebarNav}
            </aside>
          </div>
        )}

        {/* Main Workspace Content */}
        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          {/* Page Header with Application Title & Subtitle */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-4 border-b border-slate-200">
            <div>
              <h1 className="text-xl sm:text-2xl font-semibold text-slate-900 tracking-tight">
                {NAV_ITEMS.find((n) => n.id === activeSection)?.label ?? 'Retail Sales Intelligence'}
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Analyze sales performance, store operations, and regional business trends.
              </p>
            </div>
            {isProcessed && (
              <p className="text-xs text-slate-500 font-mono shrink-0">
                {activeCurrency.symbol || activeCurrency.code
                  ? `Currency: ${activeCurrency.code || activeCurrency.symbol}`
                  : 'Numeric values (no currency specified in file)'}
              </p>
            )}
          </div>

          {/* Interactive Filters Panel across analytical sections */}
          {showFilterBar && joinResult && (
            <FilterBar
              options={filterOptions}
              filters={filters}
              onChange={handleFiltersChange}
              onClearAll={() => setFilters(EMPTY_FILTERS)}
              filteredCount={filteredRecords.length}
              totalCount={joinResult.records.length}
            />
          )}

          {/* Section Views */}
          {activeSection === 'upload' || !isProcessed || !joinResult || !salesParse || !storeParse ? (
            <DataUploadPanel
              salesParse={salesParse}
              storeParse={storeParse}
              isProcessed={isProcessed}
              joinResult={joinResult}
              onSalesFileSelected={handleSalesUpload}
              onStoreFileSelected={handleStoreUpload}
              onProcessData={handleProcessData}
              onResetAll={handleResetDashboard}
            />
          ) : activeSection === 'quality' ? (
            <DataQualityPanel
              salesParse={salesParse}
              storeParse={storeParse}
              joinResult={joinResult}
            />
          ) : activeSection === 'export' ? (
            <ExportCenterPanel
              filteredRecords={filteredRecords}
              regions={regionPerf}
              categories={categoryPerf}
              stores={storePerf}
              insights={insights}
              kpis={kpis}
              filters={filters}
              currency={activeCurrency}
            />
          ) : filteredRecords.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
              <p className="text-base font-semibold text-slate-900">
                No sales records match your active filter combination
              </p>
              <p className="text-sm text-slate-500 mt-1">
                Adjust or clear your filters above to restore dashboard calculations.
              </p>
              <button
                type="button"
                onClick={() => setFilters(EMPTY_FILTERS)}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F294A] text-white text-xs font-medium hover:bg-[#1E3A8A] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear All Filters</span>
              </button>
            </div>
          ) : activeSection === 'overview' ? (
            <>
              <KPICards kpis={kpis} currency={activeCurrency} />

              <WeeklySalesTrendChart
                data={weeklyTrend}
                currency={activeCurrency}
                selectedWeeks={filters.weeks}
                onToggleWeek={(w) => toggleFilterValue('weeks', w)}
              />

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                <SalesByRegionChart
                  data={regionPerf}
                  currency={activeCurrency}
                  selectedRegions={filters.regions}
                  onToggleRegion={(r) => toggleFilterValue('regions', r)}
                />
                <CategoryPerformanceChart
                  data={categoryPerf}
                  currency={activeCurrency}
                  hasReturnData={kpis.hasReturnData}
                  selectedCategories={filters.categories}
                  onToggleCategory={(c) => toggleFilterValue('categories', c)}
                />
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                <StoreLeaderboard
                  data={storePerf}
                  currency={activeCurrency}
                  selectedStores={filters.stores}
                  onToggleStore={(s) => toggleFilterValue('stores', s)}
                />
                <StockoutRiskChart
                  stores={storePerf}
                  categories={categoryPerf}
                  currency={activeCurrency}
                  hasStockoutData={kpis.hasStockoutData}
                  selectedStores={filters.stores}
                  onToggleStore={(s) => toggleFilterValue('stores', s)}
                />
              </div>

              <BusinessInsightsPanel
                insights={insights}
                currency={activeCurrency}
                hasTargetData={kpis.hasTargetData}
                hasStockoutData={kpis.hasStockoutData}
                compact
                onViewAllInsights={() => setActiveSection('insights')}
              />
            </>
          ) : activeSection === 'regional' ? (
            <>
              <KPICards kpis={kpis} currency={activeCurrency} />
              <RegionalAnalysisView
                regions={regionPerf}
                currency={activeCurrency}
                filters={filters}
                onToggleRegion={(r) => toggleFilterValue('regions', r)}
              />
            </>
          ) : activeSection === 'category' ? (
            <>
              <KPICards kpis={kpis} currency={activeCurrency} />
              <CategoryAnalysisView
                categories={categoryPerf}
                kpis={kpis}
                currency={activeCurrency}
                filters={filters}
                onToggleCategory={(c) => toggleFilterValue('categories', c)}
              />
            </>
          ) : activeSection === 'stores' ? (
            <>
              <KPICards kpis={kpis} currency={activeCurrency} />
              <StorePerformanceView
                stores={storePerf}
                categories={categoryPerf}
                kpis={kpis}
                currency={activeCurrency}
                filters={filters}
                onToggleStore={(s) => toggleFilterValue('stores', s)}
              />
            </>
          ) : (
            <BusinessInsightsPanel
              insights={insights}
              currency={activeCurrency}
              hasTargetData={kpis.hasTargetData}
              hasStockoutData={kpis.hasStockoutData}
              onSelectStore={(s) => toggleFilterValue('stores', s)}
              onSelectCategory={(c) => toggleFilterValue('categories', c)}
            />
          )}
        </main>
      </div>
    </div>
  );
}
