import React from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  CreditCard,
  DollarSign,
  Minus,
  Percent,
  RotateCcw,
  Target,
} from 'lucide-react';
import { CurrencyInfo, DashboardKPIs } from '../types/retail';
import { formatCompactMonetary, formatMonetary, formatNumber, formatPercent } from '../utils/formatters';

interface KPICardsProps {
  kpis: DashboardKPIs;
  currency: CurrencyInfo;
}

export function KPICards({ kpis, currency }: KPICardsProps) {
  const ach = kpis.targetAchievementPct;
  const achStatus =
    ach === null
      ? { label: 'No Target Data', tone: 'text-slate-500', icon: Minus }
      : ach >= 100
        ? { label: 'On Target', tone: 'text-teal-700', icon: CheckCircle2 }
        : ach >= 90
          ? { label: 'Near Target', tone: 'text-amber-700', icon: AlertTriangle }
          : { label: 'Below Target', tone: 'text-red-700', icon: AlertTriangle };

  const AchIcon = achStatus.icon;

  const ret = kpis.returnRatePct;
  const retTone =
    ret === null
      ? 'text-slate-500'
      : ret >= 6
        ? 'text-red-700'
        : ret >= 3.5
          ? 'text-amber-700'
          : 'text-teal-700';
  const retLabel =
    ret === null ? 'Unavailable' : ret >= 6 ? 'Elevated' : ret >= 3.5 ? 'Moderate' : 'Controlled';

  const wow = kpis.salesTrendDeltaPct;

  return (
    <section
      aria-label="Key performance indicators"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4"
    >
      {/* 1. Total Net Sales */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Total Net Sales</p>
            <div className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center text-[#0F294A] shrink-0">
              <DollarSign className="w-3.5 h-3.5" />
            </div>
          </div>
          <p
            className="mt-2 text-2xl font-semibold text-slate-900 font-mono tabular-nums tracking-tight"
            title={formatMonetary(kpis.totalNetSales, currency, 2)}
          >
            {formatMonetary(kpis.totalNetSales, currency, 0)}
          </p>
        </div>
        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs tabular-nums">
          {wow !== null ? (
            <span
              className={`inline-flex items-center gap-1 font-medium font-mono ${
                wow >= 0 ? 'text-teal-700' : 'text-red-700'
              }`}
              title={`${kpis.latestWeekLabel} vs ${kpis.priorWeekLabel}`}
            >
              {wow >= 0 ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
              <span>
                {wow >= 0 ? '+' : ''}
                {wow.toFixed(1)}% WoW
              </span>
            </span>
          ) : (
            <span className="text-slate-500">{formatNumber(kpis.activeStoreCount)} active stores</span>
          )}
          <span className="text-slate-500 font-mono">{formatNumber(kpis.recordCount)} rows</span>
        </div>
      </div>

      {/* 2. Target Achievement (%) */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Target Achievement</p>
            <div className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center text-[#0F294A] shrink-0">
              <Target className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900 font-mono tabular-nums tracking-tight">
            {formatPercent(kpis.targetAchievementPct, 1)}
          </p>
        </div>
        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs tabular-nums">
          <span className={`inline-flex items-center gap-1 font-medium ${achStatus.tone}`}>
            <AchIcon className="w-3.5 h-3.5" />
            <span>{achStatus.label}</span>
          </span>
          <span className="text-slate-500 font-mono">
            {kpis.hasTargetData ? `Goal ${formatCompactMonetary(kpis.totalSalesTarget, currency)}` : '—'}
          </span>
        </div>
      </div>

      {/* 3. Average Transaction Value */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Avg Transaction Value</p>
            <div className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center text-teal-700 shrink-0">
              <CreditCard className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900 font-mono tabular-nums tracking-tight">
            {formatMonetary(kpis.averageTransactionValue, currency, 2)}
          </p>
        </div>
        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 tabular-nums">
          <span>Transactions</span>
          <span className="font-mono text-slate-700">
            {kpis.hasTransactionData ? formatNumber(kpis.totalTransactions) : 'N/A'}
          </span>
        </div>
      </div>

      {/* 4. Return Rate (%) */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Return Rate</p>
            <div className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center text-slate-700 shrink-0">
              <RotateCcw className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900 font-mono tabular-nums tracking-tight">
            {formatPercent(kpis.returnRatePct, 2)}
          </p>
        </div>
        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs tabular-nums">
          <span className={`font-medium ${retTone}`}>{retLabel}</span>
          <span className="font-mono text-slate-600">
            {kpis.hasReturnData ? formatCompactMonetary(kpis.totalReturnAmount, currency) : 'N/A'}
          </span>
        </div>
      </div>

      {/* 5. Discount Rate (%) */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Discount Rate</p>
            <div className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center text-teal-700 shrink-0">
              <Percent className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900 font-mono tabular-nums tracking-tight">
            {formatPercent(kpis.discountRatePct, 2)}
          </p>
        </div>
        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 tabular-nums">
          <span>{kpis.hasGrossSalesData ? 'Of Gross Sales' : 'Discount Amt'}</span>
          <span className="font-mono text-slate-700">
            {kpis.hasDiscountData ? formatCompactMonetary(kpis.totalDiscountAmount, currency) : 'N/A'}
          </span>
        </div>
      </div>
    </section>
  );
}
