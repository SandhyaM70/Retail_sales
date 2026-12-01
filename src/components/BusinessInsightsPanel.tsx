import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { BusinessInsights, CurrencyInfo } from '../types/retail';
import { formatCompactMonetary, formatPercent } from '../utils/formatters';

interface BusinessInsightsPanelProps {
  insights: BusinessInsights;
  currency: CurrencyInfo;
  hasTargetData: boolean;
  hasStockoutData: boolean;
  compact?: boolean;
  onSelectStore?: (storeId: string) => void;
  onSelectCategory?: (category: string) => void;
  onViewAllInsights?: () => void;
}

export function BusinessInsightsPanel({
  insights,
  currency,
  hasTargetData,
  hasStockoutData,
  compact = false,
  onSelectStore,
  onSelectCategory,
  onViewAllInsights,
}: BusinessInsightsPanelProps) {
  const severityBadge = (sev: 'positive' | 'warning' | 'critical' | 'neutral') => {
    if (sev === 'positive') {
      return { label: 'Strong', tone: 'text-teal-700', icon: CheckCircle2 };
    }
    if (sev === 'critical') {
      return { label: 'Action Needed', tone: 'text-red-700', icon: AlertTriangle };
    }
    if (sev === 'warning') {
      return { label: 'Monitor', tone: 'text-amber-700', icon: TrendingDown };
    }
    return { label: 'Informational', tone: 'text-slate-600', icon: Info };
  };

  const displayedInsights = compact
    ? insights.structuredInsights.slice(0, 4)
    : insights.structuredInsights;

  return (
    <section
      aria-label="Business intelligence and insights"
      className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Business Intelligence & Insights
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Calculated exclusively from filtered dataset metrics — no fabricated benchmarks
          </p>
        </div>

        {compact && onViewAllInsights && (
          <button
            type="button"
            onClick={onViewAllInsights}
            className="text-xs font-medium text-[#0F294A] hover:underline whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
          >
            View All {insights.structuredInsights.length} Insights →
          </button>
        )}
      </div>

      {/* Structured Insight Cards (Observation, Supporting Metric, Implication, Action) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {displayedInsights.map((item) => {
          const meta = severityBadge(item.severity);
          const Icon = meta.icon;
          return (
            <article
              key={item.id}
              className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
                <h4 className="text-sm font-semibold text-slate-900">{item.topic}</h4>
                <span className={`inline-flex items-center gap-1 text-xs font-medium shrink-0 ${meta.tone}`}>
                  <Icon className="w-3.5 h-3.5" />
                  <span>{meta.label}</span>
                </span>
              </div>

              <dl className="space-y-2 text-xs leading-relaxed">
                <div>
                  <dt className="font-semibold text-slate-500">Observation</dt>
                  <dd className="text-slate-800 mt-0.5">{item.observation}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-slate-500">Supporting Metric</dt>
                  <dd className="text-slate-900 font-mono tabular-nums mt-0.5">{item.supportingMetric}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-slate-500">Business Implication</dt>
                  <dd className="text-slate-700 mt-0.5">{item.businessImplication}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#0F294A]">Suggested Action</dt>
                  <dd className="text-slate-900 font-medium mt-0.5">{item.suggestedAction}</dd>
                </div>
              </dl>
            </article>
          );
        })}
      </div>

      {/* Detailed Drilldown Tables when in Full Business Insights View */}
      {!compact && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-4 border-t border-slate-200">
          {/* Stores Missing Targets */}
          <div>
            <h4 className="text-xs font-semibold text-slate-800 mb-3 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
              <span>Stores Missing Sales Targets ({insights.storesMissingTargets.length})</span>
            </h4>
            {!hasTargetData ? (
              <p className="text-xs text-slate-400">Sales target data not present in uploaded file.</p>
            ) : insights.storesMissingTargets.length === 0 ? (
              <p className="text-xs text-teal-700">All filtered stores met or exceeded their targets.</p>
            ) : (
              <ul className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                {insights.storesMissingTargets.map((s) => (
                  <li key={s.storeId}>
                    <button
                      type="button"
                      onClick={() => onSelectStore?.(s.storeId)}
                      className="w-full py-2 flex items-center justify-between gap-2 text-left hover:bg-slate-50 rounded px-1.5 -mx-1.5 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-900 truncate">{s.storeName}</p>
                        <p className="text-[11px] text-slate-500 truncate">{s.region} · {s.city}</p>
                      </div>
                      <div className="text-right font-mono tabular-nums shrink-0">
                        <p className="text-xs font-semibold text-red-700">{formatPercent(s.achievementPct, 1)}</p>
                        <p className="text-[11px] text-slate-500">-{formatCompactMonetary(Math.abs(s.variance), currency)}</p>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Categories by Return Rate & Discount */}
          <div>
            <h4 className="text-xs font-semibold text-slate-800 mb-3 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-[#0F294A]" />
              <span>Categories by Return & Discount Rate</span>
            </h4>
            {insights.highestReturnCategories.length === 0 && insights.highDiscountCategories.length === 0 ? (
              <p className="text-xs text-slate-400">Return and discount metrics unavailable.</p>
            ) : (
              <ul className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                {(insights.highestReturnCategories.length > 0
                  ? insights.highestReturnCategories
                  : insights.highDiscountCategories
                ).map((c) => (
                  <li key={c.category}>
                    <button
                      type="button"
                      onClick={() => onSelectCategory?.(c.category)}
                      className="w-full py-2 flex items-center justify-between gap-2 text-left hover:bg-slate-50 rounded px-1.5 -mx-1.5 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-900 truncate">{c.category}</p>
                        <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                          {formatCompactMonetary(c.netSales, currency)} net sales
                        </p>
                      </div>
                      <div className="text-right font-mono tabular-nums shrink-0">
                        <p className="text-xs font-semibold text-slate-900">
                          Ret {formatPercent(c.returnRatePct, 2)}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Disc {formatPercent(c.discountRatePct, 2)}
                        </p>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Declining Weeks & Stockout Risk Stores */}
          <div>
            <h4 className="text-xs font-semibold text-slate-800 mb-3 flex items-center gap-1.5">
              <TrendingDown className="w-3.5 h-3.5 text-red-600" />
              <span>Weeks with Sales Decline & Stockout Risks</span>
            </h4>
            <div className="space-y-3 max-h-64 overflow-y-auto">
              {insights.decliningWeeks.length > 0 && (
                <div>
                  <p className="text-[11px] font-medium text-slate-500 mb-1">Declining Weeks (WoW)</p>
                  <ul className="space-y-1">
                    {insights.decliningWeeks.slice(0, 5).map((w) => (
                      <li key={w.week} className="flex justify-between text-xs font-mono tabular-nums">
                        <span className="text-slate-700">{w.week}</span>
                        <span className="text-red-700 font-medium">{formatPercent(w.wowChangePct, 1)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <p className="text-[11px] font-medium text-slate-500 mb-1">High Stockout Risk Stores</p>
                {!hasStockoutData ? (
                  <p className="text-xs text-slate-400">Stockout analysis unavailable.</p>
                ) : insights.highStockoutStores.length === 0 ? (
                  <p className="text-xs text-teal-700">Zero high-risk stores detected.</p>
                ) : (
                  <ul className="space-y-1">
                    {insights.highStockoutStores.slice(0, 5).map((s) => (
                      <li key={s.storeId}>
                        <button
                          type="button"
                          onClick={() => onSelectStore?.(s.storeId)}
                          className="w-full flex justify-between text-xs hover:bg-slate-50 rounded px-1 -mx-1 py-0.5 cursor-pointer"
                        >
                          <span className="text-slate-800 truncate">{s.storeName}</span>
                          <span className="font-mono text-red-700 font-medium shrink-0">
                            {s.riskScore.toFixed(0)}/100
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
