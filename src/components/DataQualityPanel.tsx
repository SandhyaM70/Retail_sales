import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, FileWarning, Link2 } from 'lucide-react';
import { JoinResult, ParseResult, StoreMasterRecord, WeeklySalesRecord } from '../types/retail';

interface DataQualityPanelProps {
  salesParse: ParseResult<WeeklySalesRecord>;
  storeParse: ParseResult<StoreMasterRecord>;
  joinResult: JoinResult;
}

export function DataQualityPanel({
  salesParse,
  storeParse,
  joinResult,
}: DataQualityPanelProps) {
  const totalUploaded = salesParse.totalRows + storeParse.totalRows;
  const totalValid = salesParse.quality.validRecords + storeParse.quality.validRecords;
  const totalInvalid = salesParse.quality.invalidRecords + storeParse.quality.invalidRecords;
  const totalMissing = salesParse.quality.totalMissingCells + storeParse.quality.totalMissingCells;
  const totalDuplicates = salesParse.quality.duplicateCount + storeParse.quality.duplicateCount;

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-lg font-semibold text-slate-900">Data Quality & Validation Audit</h2>
        <p className="text-sm text-slate-600 mt-1">
          Transparent audit of uploaded rows, missing values, duplicates, invalid records, and Store ID join coverage across both datasets.
        </p>

        {/* Top Quality KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3 mt-5">
          {[
            { label: 'Total Uploaded Rows', value: totalUploaded.toLocaleString(), tone: 'text-slate-900' },
            { label: 'Valid Records', value: totalValid.toLocaleString(), tone: 'text-teal-700' },
            {
              label: 'Invalid Records',
              value: totalInvalid.toLocaleString(),
              tone: totalInvalid > 0 ? 'text-red-700' : 'text-slate-900',
            },
            {
              label: 'Missing Values',
              value: totalMissing.toLocaleString(),
              tone: totalMissing > 0 ? 'text-amber-700' : 'text-slate-900',
            },
            {
              label: 'Duplicate Records',
              value: totalDuplicates.toLocaleString(),
              tone: totalDuplicates > 0 ? 'text-amber-700' : 'text-slate-900',
            },
            {
              label: 'Unmatched Store IDs',
              value: joinResult.unmatchedStoreIds.length.toLocaleString(),
              tone: joinResult.unmatchedStoreIds.length > 0 ? 'text-red-700' : 'text-teal-700',
            },
            {
              label: 'Joined Records',
              value: joinResult.matchedRowCount.toLocaleString(),
              tone: 'text-[#0F294A]',
            },
          ].map((stat) => (
            <div key={stat.label} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
              <p className="text-[11px] font-medium text-slate-500">{stat.label}</p>
              <p className={`mt-1.5 text-xl font-semibold font-mono tabular-nums ${stat.tone}`}>
                {stat.value}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Calculation Impact Explanations */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h3 className="text-base font-semibold text-slate-900 mb-3 flex items-center gap-2">
          <Link2 className="w-4 h-4 text-[#0F294A]" />
          <span>How Data Quality Affects Calculations</span>
        </h3>
        <ul className="space-y-2 text-xs text-slate-700">
          {joinResult.impactNotes.map((note, idx) => (
            <li key={idx} className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50/50 p-3">
              {note.includes('cleanly') ? (
                <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              )}
              <span>{note}</span>
            </li>
          ))}
          <li className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50/50 p-3">
            <CheckCircle2 className="w-4 h-4 text-[#0F294A] shrink-0 mt-0.5" />
            <span>
              <strong>Currency Detection:</strong> {salesParse.currency.source || storeParse.currency.source || 'No currency symbol specified in uploaded files — values formatted as plain numbers.'}
            </span>
          </li>
        </ul>
      </div>

      {/* Dataset-by-Dataset Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Missing Values Table */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-1">Missing Values by Column</h3>
          <p className="text-xs text-slate-500 mb-4">
            Blank, &ldquo;N/A&rdquo;, or null cells across both uploaded files
          </p>

          {totalMissing === 0 ? (
            <div className="flex items-center gap-2 text-xs text-teal-700 py-4">
              <CheckCircle2 className="w-4 h-4" />
              <span>Zero missing values detected across all columns.</span>
            </div>
          ) : (
            <div className="max-h-72 overflow-y-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600 sticky top-0">
                  <tr>
                    <th className="py-2 px-3">Source File</th>
                    <th className="py-2 px-3">Column</th>
                    <th className="py-2 px-3 text-right">Missing</th>
                    <th className="py-2 px-3 text-right">Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {salesParse.quality.missingValuesByColumn.map((m) => (
                    <tr key={`sales-${m.column}`}>
                      <td className="py-2 px-3 text-slate-500">Weekly Sales</td>
                      <td className="py-2 px-3 font-mono text-slate-900">{m.column}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-amber-700 font-medium">
                        {m.missingCount.toLocaleString()}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-500">
                        {((m.missingCount / m.totalRows) * 100).toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                  {storeParse.quality.missingValuesByColumn.map((m) => (
                    <tr key={`store-${m.column}`}>
                      <td className="py-2 px-3 text-slate-500">Store Master</td>
                      <td className="py-2 px-3 font-mono text-slate-900">{m.column}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-amber-700 font-medium">
                        {m.missingCount.toLocaleString()}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-500">
                        {((m.missingCount / m.totalRows) * 100).toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Duplicates & Unmatched Store IDs */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 mb-1">Duplicate Records Audit</h3>
            <p className="text-xs text-slate-500 mb-3">
              Duplicate Store IDs in Store Master are deduplicated; duplicate sales keys are flagged.
            </p>
            {totalDuplicates === 0 ? (
              <div className="flex items-center gap-2 text-xs text-teal-700">
                <CheckCircle2 className="w-4 h-4" />
                <span>No duplicate keys detected in either file.</span>
              </div>
            ) : (
              <div className="space-y-2 text-xs">
                {storeParse.quality.duplicateCount > 0 && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3">
                    <p className="font-semibold text-amber-900">
                      Store Master Duplicate IDs ({storeParse.quality.duplicateCount}) — Deduplicated
                    </p>
                    <p className="font-mono text-[11px] text-amber-800 mt-1">
                      {storeParse.quality.duplicateExamples.join(', ')}
                    </p>
                  </div>
                )}
                {salesParse.quality.duplicateCount > 0 && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3">
                    <p className="font-semibold text-amber-900">
                      Weekly Sales Duplicate Keys ({salesParse.quality.duplicateCount})
                    </p>
                    <p className="font-mono text-[11px] text-amber-800 mt-1">
                      {salesParse.quality.duplicateExamples.join(', ')}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-slate-100">
            <h3 className="text-sm font-semibold text-slate-900 mb-1">Unmatched Store IDs</h3>
            <p className="text-xs text-slate-500 mb-3">
              Store IDs in Weekly Sales with no matching row in Store Master
            </p>
            {joinResult.unmatchedStoreIds.length === 0 ? (
              <div className="flex items-center gap-2 text-xs text-teal-700">
                <CheckCircle2 className="w-4 h-4" />
                <span>100% of sales Store IDs matched Store Master.</span>
              </div>
            ) : (
              <div className="rounded-lg border border-red-200 bg-red-50/60 p-3 text-xs text-red-900">
                <p className="font-semibold">
                  {joinResult.unmatchedRowCount.toLocaleString()} sales row(s) affected across{' '}
                  {joinResult.unmatchedStoreIds.length} Store ID(s):
                </p>
                <p className="font-mono text-[11px] mt-1">
                  {joinResult.unmatchedStoreIds.join(', ')}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Invalid Records Log (Never silently discarded) */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
              <FileWarning className="w-4 h-4 text-red-600" />
              <span>Invalid Records Log ({totalInvalid})</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Every rejected row is logged below with its spreadsheet row number and validation reason.
            </p>
          </div>
        </div>

        {totalInvalid === 0 ? (
          <div className="flex items-center gap-2 text-xs text-teal-700 py-3">
            <CheckCircle2 className="w-4 h-4" />
            <span>Zero invalid records — all uploaded rows contained valid required fields.</span>
          </div>
        ) : (
          <div className="max-h-72 overflow-y-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600 sticky top-0">
                <tr>
                  <th className="py-2 px-3">Source File</th>
                  <th className="py-2 px-3">Row #</th>
                  <th className="py-2 px-3">Reason</th>
                  <th className="py-2 px-3">Raw Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {salesParse.quality.invalidRows.map((inv) => (
                  <tr key={`s-${inv.rowIndex}`}>
                    <td className="py-2 px-3 text-slate-500 whitespace-nowrap">Weekly Sales</td>
                    <td className="py-2 px-3 font-mono tabular-nums text-slate-800">{inv.rowIndex}</td>
                    <td className="py-2 px-3 text-red-700 font-medium">{inv.reason}</td>
                    <td className="py-2 px-3 font-mono text-[11px] text-slate-600">{inv.rawSummary}</td>
                  </tr>
                ))}
                {storeParse.quality.invalidRows.map((inv) => (
                  <tr key={`m-${inv.rowIndex}`}>
                    <td className="py-2 px-3 text-slate-500 whitespace-nowrap">Store Master</td>
                    <td className="py-2 px-3 font-mono tabular-nums text-slate-800">{inv.rowIndex}</td>
                    <td className="py-2 px-3 text-red-700 font-medium">{inv.reason}</td>
                    <td className="py-2 px-3 font-mono text-[11px] text-slate-600">{inv.rawSummary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inspected Raw Column Headers */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-1.5">
          <AlertCircle className="w-4 h-4 text-[#0F294A]" />
          <span>Detected Spreadsheet Headers</span>
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5">
            <p className="font-semibold text-slate-800 mb-1.5">
              {salesParse.fileName} ({salesParse.columnCount} columns)
            </p>
            <p className="font-mono text-[11px] text-slate-600 leading-relaxed">
              {salesParse.detectedColumns.join(' · ')}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5">
            <p className="font-semibold text-slate-800 mb-1.5">
              {storeParse.fileName} ({storeParse.columnCount} columns)
            </p>
            <p className="font-mono text-[11px] text-slate-600 leading-relaxed">
              {storeParse.detectedColumns.join(' · ')}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
