import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  Play,
  RefreshCw,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { JoinResult, ParseResult, StoreMasterRecord, WeeklySalesRecord } from '../types/retail';

interface DataUploadPanelProps {
  salesParse: ParseResult<WeeklySalesRecord> | null;
  storeParse: ParseResult<StoreMasterRecord> | null;
  isProcessed: boolean;
  joinResult: JoinResult | null;
  onSalesFileSelected: (file: File) => Promise<void>;
  onStoreFileSelected: (file: File) => Promise<void>;
  onProcessData: () => void;
  onResetAll: () => void;
}

interface UploadCardProps {
  inputId: string;
  title: string;
  expectedFilename: string;
  expectedDimensions: string;
  description: string;
  requiredColumns: string[];
  parseResult: ParseResult<unknown> | null;
  isLoading: boolean;
  onFileSelected: (file: File) => Promise<void>;
}

function UploadCard({
  inputId,
  title,
  expectedFilename,
  expectedDimensions,
  description,
  requiredColumns,
  parseResult,
  isLoading,
  onFileSelected,
}: UploadCardProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    void onFileSelected(files[0]);
  };

  const hasError = Boolean(parseResult && !parseResult.success);
  const isSuccess = Boolean(parseResult && parseResult.success);

  return (
    <div
      className={`rounded-xl border bg-white p-6 flex flex-col justify-between transition-colors ${
        hasError
          ? 'border-red-300'
          : isSuccess
            ? 'border-teal-300'
            : isDragging
              ? 'border-blue-600 bg-blue-50/20'
              : 'border-slate-200'
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-4 mb-3">
          <div>
            <p className="text-xs font-mono text-slate-500 mb-1">
              {expectedFilename} · {expectedDimensions}
            </p>
            <h3 className="text-base font-semibold text-slate-900">{title}</h3>
          </div>
          {isLoading ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-800 shrink-0">
              <div className="w-3.5 h-3.5 border-2 border-blue-800 border-t-transparent rounded-full animate-spin" />
              <span>Parsing...</span>
            </span>
          ) : isSuccess ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 shrink-0">
              <CheckCircle2 className="w-4 h-4" />
              <span>Validated</span>
            </span>
          ) : hasError ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 shrink-0">
              <AlertCircle className="w-4 h-4" />
              <span>Validation Failed</span>
            </span>
          ) : (
            <span className="text-xs font-medium text-slate-400 shrink-0">Pending Upload</span>
          )}
        </div>

        <p className="text-sm text-slate-600 mb-4 leading-relaxed">{description}</p>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            handleFiles(e.dataTransfer.files);
          }}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          className={`cursor-pointer rounded-lg border border-dashed px-4 py-6 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-800 ${
            isDragging
              ? 'border-blue-600 bg-blue-50/40'
              : isSuccess
                ? 'border-teal-200 bg-teal-50/30 hover:bg-teal-50/60'
                : 'border-slate-300 bg-slate-50/70 hover:bg-slate-100/70'
          }`}
        >
          <input
            id={inputId}
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => {
              handleFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <div className="flex flex-col items-center gap-2">
            <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-700">
              {isLoading ? (
                <div className="w-4 h-4 border-2 border-blue-800 border-t-transparent rounded-full animate-spin" />
              ) : isSuccess ? (
                <FileSpreadsheet className="w-5 h-5 text-teal-700" />
              ) : (
                <Upload className="w-5 h-5 text-slate-600" />
              )}
            </div>
            {isLoading ? (
              <p className="text-sm font-medium text-slate-700">Reading all worksheet rows...</p>
            ) : parseResult ? (
              <div>
                <p className="text-sm font-medium text-slate-900">{parseResult.fileName}</p>
                <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                  {parseResult.totalRows.toLocaleString()} rows · {parseResult.columnCount} columns
                  {parseResult.sheetName ? ` · Sheet: ${parseResult.sheetName}` : ''}
                </p>
              </div>
            ) : (
              <div>
                <p className="text-sm font-medium text-slate-800">
                  Drop <span className="text-[#0F294A] underline">{expectedFilename}</span> or click to browse
                </p>
                <p className="text-xs text-slate-500 mt-0.5">Supports .xlsx, .xls, and .csv (client-side only)</p>
              </div>
            )}
          </div>
        </div>

        {parseResult && (
          <div className="mt-3 flex items-center justify-between gap-2">
            <span className="text-xs text-slate-500 tabular-nums">
              Status: <strong className={isSuccess ? 'text-teal-700' : 'text-red-700'}>{isSuccess ? 'Ready to join' : 'Fix required'}</strong>
            </span>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Replace File</span>
            </button>
          </div>
        )}

        {parseResult && parseResult.errors.length > 0 && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 space-y-1.5">
            {parseResult.errors.map((err, idx) => (
              <p key={idx} className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span>{err}</span>
              </p>
            ))}
          </div>
        )}

        {parseResult && parseResult.warnings.length > 0 && (
          <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 space-y-1">
            {parseResult.warnings.map((warn, idx) => (
              <p key={idx} className="flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
                <span>{warn}</span>
              </p>
            ))}
          </div>
        )}

        {/* Dynamic Column Mapping Inspection */}
        {parseResult && Object.keys(parseResult.mappedColumns).length > 0 && (
          <div className="mt-4 pt-3 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-700 mb-2">
              Inspected Column Mapping ({Object.keys(parseResult.mappedColumns).length} mapped / {parseResult.columnCount} detected)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
              {Object.entries(parseResult.mappedColumns).map(([field, col]) => (
                <div key={field} className="flex items-center justify-between gap-2 rounded bg-slate-50 px-2.5 py-1 border border-slate-200/80">
                  <span className="text-slate-500">{field}</span>
                  <span className="font-mono font-medium text-slate-800 truncate">{col}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-500">
        <span className="font-medium text-slate-700">Required fields: </span>
        {requiredColumns.join(', ')}
      </div>
    </div>
  );
}

export function DataUploadPanel({
  salesParse,
  storeParse,
  isProcessed,
  joinResult,
  onSalesFileSelected,
  onStoreFileSelected,
  onProcessData,
  onResetAll,
}: DataUploadPanelProps) {
  const [loadingSales, setLoadingSales] = useState(false);
  const [loadingStore, setLoadingStore] = useState(false);

  const handleSales = async (file: File) => {
    setLoadingSales(true);
    try {
      await onSalesFileSelected(file);
    } finally {
      setLoadingSales(false);
    }
  };

  const handleStore = async (file: File) => {
    setLoadingStore(true);
    try {
      await onStoreFileSelected(file);
    } finally {
      setLoadingStore(false);
    }
  };

  const bothValid = Boolean(salesParse?.success && storeParse?.success);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Excel & CSV Data Upload</h2>
            <p className="text-sm text-slate-600 mt-1">
              Upload both datasets to inspect headers, validate row quality, and join records locally on Store ID. No data leaves your browser.
            </p>
          </div>
          {(salesParse || storeParse) && (
            <button
              type="button"
              onClick={onResetAll}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Data</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <UploadCard
          inputId="upload-weekly-sales"
          title="1. Weekly Sales Dataset"
          expectedFilename="retail_weekly_sales.xlsx"
          expectedDimensions="Expected ~1,920 rows · 19 columns"
          description="Weekly store-by-category sales metrics including Net Sales, Sales Target, Transactions, Returns, Discounts, and Stockout/Inventory fields."
          requiredColumns={['Store ID', 'Week', 'Product Category', 'Net Sales']}
          parseResult={salesParse}
          isLoading={loadingSales}
          onFileSelected={handleSales}
        />

        <UploadCard
          inputId="upload-store-master"
          title="2. Store Master Dataset"
          expectedFilename="store_master.xlsx"
          expectedDimensions="Expected ~20 rows · 5 columns"
          description="Store reference directory mapping Store ID to Store Name, Region, City, and Store Format."
          requiredColumns={['Store ID', 'Region', 'City', 'Store Format']}
          parseResult={storeParse}
          isLoading={loadingStore}
          onFileSelected={handleStore}
        />
      </div>

      {/* Process Data Action Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center text-[#0F294A] shrink-0">
            <Database className="w-4 h-4" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">
              {isProcessed && joinResult
                ? 'Dataset Processed & Active'
                : bothValid
                  ? 'Both Files Validated — Ready to Join & Process'
                  : 'Waiting for Valid Sales and Store Master Files'}
            </p>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {isProcessed && joinResult
                ? `Joined ${joinResult.matchedRowCount.toLocaleString()} matched rows (${joinResult.validSalesRows.toLocaleString()} valid sales rows across ${joinResult.validStoreRows} stores).`
                : bothValid
                  ? `Sales (${salesParse!.records.length.toLocaleString()} valid rows) + Store Master (${storeParse!.records.length} stores) ready to join on Store ID.`
                  : 'Upload and validate both spreadsheets above to enable the Process Data action.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={!bothValid}
          onClick={onProcessData}
          className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
            bothValid
              ? 'bg-[#0F294A] text-white hover:bg-[#1E3A8A] cursor-pointer'
              : 'bg-slate-100 text-slate-400 cursor-not-allowed'
          }`}
        >
          <Play className="w-4 h-4" />
          <span>{isProcessed ? 'Re-Process & Open Overview' : 'Process Data'}</span>
        </button>
      </div>
    </div>
  );
}
