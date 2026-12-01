import * as XLSX from 'xlsx';
import {
  ColumnMissingStat,
  CurrencyInfo,
  DataQualityReport,
  InvalidRowDetail,
  ParseResult,
  StoreMasterRecord,
  WeeklySalesRecord,
} from '../types/retail';

function normalizeHeader(header: string): string {
  return String(header ?? '')
    .trim()
    .toLowerCase()
    .replace(/[%()]/g, (m) => (m === '%' ? ' pct ' : ' '))
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function normalizeStoreId(id: unknown): string {
  return String(id ?? '').trim().toUpperCase();
}

function isBlank(val: unknown): boolean {
  if (val === null || val === undefined) return true;
  const s = String(val).trim();
  return s === '' || s.toLowerCase() === 'null' || s.toLowerCase() === 'n/a' || s.toLowerCase() === 'na' || s === '-';
}

function parseSafeNumber(val: unknown): { value: number | null; wasInvalidText: boolean } {
  if (val === null || val === undefined || val === '') {
    return { value: null, wasInvalidText: false };
  }
  if (typeof val === 'number') {
    return Number.isFinite(val)
      ? { value: val, wasInvalidText: false }
      : { value: null, wasInvalidText: true };
  }
  const str = String(val).trim();
  if (!str || str === '-' || /^(n\/a|na|null|none)$/i.test(str)) {
    return { value: null, wasInvalidText: false };
  }
  const isParenNegative = /^\(.*\)$/.test(str);
  const cleaned = str.replace(/[$€£¥₹,\s%()]/g, '');
  if (!cleaned) return { value: null, wasInvalidText: true };
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed)) {
    return { value: null, wasInvalidText: true };
  }
  return {
    value: isParenNegative ? -Math.abs(parsed) : parsed,
    wasInvalidText: false,
  };
}

function parseBooleanFlag(val: unknown): boolean | null {
  if (isBlank(val)) return null;
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val > 0;
  const s = String(val).trim().toLowerCase();
  if (['true', 'yes', 'y', '1', 'high', 'stockout', 'oos'].includes(s)) return true;
  if (['false', 'no', 'n', '0', 'none', 'ok', 'normal'].includes(s)) return false;
  return null;
}

function formatWeekAndSortKey(val: unknown): { label: string; sortKey: number; isValid: boolean } {
  if (isBlank(val)) return { label: '', sortKey: 0, isValid: false };

  if (val instanceof Date) {
    if (Number.isNaN(val.getTime())) {
      return { label: '', sortKey: 0, isValid: false };
    }
    const year = val.getFullYear();
    const month = String(val.getMonth() + 1).padStart(2, '0');
    const day = String(val.getDate()).padStart(2, '0');
    return {
      label: `${year}-${month}-${day}`,
      sortKey: val.getTime(),
      isValid: true,
    };
  }

  if (typeof val === 'number' && Number.isFinite(val)) {
    if (val > 25000 && val < 80000) {
      const utcDays = Math.floor(val - 25569);
      const date = new Date(utcDays * 86400 * 1000);
      if (!Number.isNaN(date.getTime())) {
        const year = date.getUTCFullYear();
        const month = String(date.getUTCMonth() + 1).padStart(2, '0');
        const day = String(date.getUTCDate()).padStart(2, '0');
        return {
          label: `${year}-${month}-${day}`,
          sortKey: date.getTime(),
          isValid: true,
        };
      }
    }
    if (val >= 1 && val <= 5300) {
      return {
        label: `Week ${String(Math.round(val)).padStart(2, '0')}`,
        sortKey: val,
        isValid: true,
      };
    }
    return { label: String(val), sortKey: val, isValid: false };
  }

  const raw = String(val).trim();
  if (!raw || /invalid/i.test(raw)) {
    return { label: '', sortKey: 0, isValid: false };
  }

  if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/.test(raw) || /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$/.test(raw)) {
    const d = new Date(raw);
    if (!Number.isNaN(d.getTime())) {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return {
        label: `${year}-${month}-${day}`,
        sortKey: d.getTime(),
        isValid: true,
      };
    }
    return { label: '', sortKey: 0, isValid: false };
  }

  const yearWeekMatch = raw.match(/(\d{4})[-_\s]*W(?:eek|k)?\s*(\d{1,2})/i);
  if (yearWeekMatch) {
    const yr = Number(yearWeekMatch[1]);
    const wk = Number(yearWeekMatch[2]);
    return { label: raw, sortKey: yr * 100 + wk, isValid: true };
  }

  const weekOnlyMatch = raw.match(/^(?:week|wk|w)[\s\-_]*(\d{1,3})$/i);
  if (weekOnlyMatch) {
    const wk = Number(weekOnlyMatch[1]);
    return { label: raw, sortKey: wk, isValid: true };
  }

  const parsedDate = Date.parse(raw);
  if (!Number.isNaN(parsedDate) && /[a-zA-Z]{3,}|\d{4}/.test(raw)) {
    const d = new Date(parsedDate);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return { label: `${year}-${month}-${day}`, sortKey: parsedDate, isValid: true };
  }

  const numMatch = raw.match(/(\d+)/);
  if (!numMatch) {
    // Reject obvious non-date garbage strings if they look malformed
    return { label: raw, sortKey: raw.charCodeAt(0), isValid: raw.length <= 24 };
  }

  return {
    label: raw,
    sortKey: Number(numMatch[1]),
    isValid: true,
  };
}

function findColumn(
  normalizedHeaders: Map<string, string>,
  aliases: string[]
): string | null {
  for (const alias of aliases) {
    const match = normalizedHeaders.get(alias);
    if (match) return match;
  }
  return null;
}

function findColumnByFuzzyIncludes(
  headers: string[],
  keywords: string[]
): string | null {
  for (const h of headers) {
    const norm = normalizeHeader(h);
    if (keywords.every((kw) => norm.includes(kw))) {
      return h;
    }
  }
  return null;
}

function detectCurrencyFromSheet(
  sheet: XLSX.WorkSheet | null,
  headers: string[],
  rows: Record<string, unknown>[],
  salesColName: string | null
): CurrencyInfo {
  // 1. Check headers for explicit currency indicators
  const headerStr = headers.join(' ');
  if (/\(\s*\$\s*\)|usd/i.test(headerStr)) {
    return { symbol: '$', code: 'USD', source: 'Detected from column header' };
  }
  if (/\(\s*€\s*\)|eur/i.test(headerStr)) {
    return { symbol: '€', code: 'EUR', source: 'Detected from column header' };
  }
  if (/\(\s*£\s*\)|gbp/i.test(headerStr)) {
    return { symbol: '£', code: 'GBP', source: 'Detected from column header' };
  }
  if (/\(\s*₹\s*\)|inr/i.test(headerStr)) {
    return { symbol: '₹', code: 'INR', source: 'Detected from column header' };
  }

  // 2. Check a dedicated currency column if present
  const currencyCol = headers.find((h) => normalizeHeader(h) === 'currency' || normalizeHeader(h) === 'currency_code');
  if (currencyCol) {
    for (const r of rows.slice(0, 20)) {
      const code = String(r[currencyCol] ?? '').trim().toUpperCase();
      if (code === 'USD' || code === '$') return { symbol: '$', code: 'USD', source: `Detected from "${currencyCol}" column` };
      if (code === 'EUR' || code === '€') return { symbol: '€', code: 'EUR', source: `Detected from "${currencyCol}" column` };
      if (code === 'GBP' || code === '£') return { symbol: '£', code: 'GBP', source: `Detected from "${currencyCol}" column` };
      if (code === 'INR' || code === '₹') return { symbol: '₹', code: 'INR', source: `Detected from "${currencyCol}" column` };
      if (/^[A-Z]{3}$/.test(code)) return { symbol: null, code, source: `Detected from "${currencyCol}" column` };
    }
  }

  // 3. Inspect SheetJS cell number formats (.z) and formatted text (.w)
  if (sheet) {
    const keys = Object.keys(sheet).filter((k) => !k.startsWith('!')).slice(0, 300);
    for (const key of keys) {
      const cell = sheet[key] as XLSX.CellObject | undefined;
      if (!cell || cell.t !== 'n') continue;
      const fmt = String(cell.z ?? '');
      const formatted = String(cell.w ?? '');
      if (fmt.includes('$') || formatted.includes('$')) {
        return { symbol: '$', code: 'USD', source: 'Detected from Excel currency format' };
      }
      if (fmt.includes('€') || formatted.includes('€')) {
        return { symbol: '€', code: 'EUR', source: 'Detected from Excel currency format' };
      }
      if (fmt.includes('£') || formatted.includes('£')) {
        return { symbol: '£', code: 'GBP', source: 'Detected from Excel currency format' };
      }
      if (fmt.includes('₹') || formatted.includes('₹')) {
        return { symbol: '₹', code: 'INR', source: 'Detected from Excel currency format' };
      }
    }
  }

  // 4. Inspect string values in sales column (for CSV files with embedded symbols)
  if (salesColName) {
    for (const r of rows.slice(0, 50)) {
      const raw = String(r[salesColName] ?? '');
      if (raw.includes('$')) return { symbol: '$', code: 'USD', source: 'Detected from value formatting' };
      if (raw.includes('€')) return { symbol: '€', code: 'EUR', source: 'Detected from value formatting' };
      if (raw.includes('£')) return { symbol: '£', code: 'GBP', source: 'Detected from value formatting' };
      if (raw.includes('₹')) return { symbol: '₹', code: 'INR', source: 'Detected from value formatting' };
    }
  }

  // Never invent currency symbol if unspecified
  return {
    symbol: null,
    code: null,
    source: 'No currency symbol specified in file',
  };
}

async function readSpreadsheetRows(file: File): Promise<{
  sheetName: string;
  sheet: XLSX.WorkSheet | null;
  headers: string[];
  rows: { excelRowNumber: number; data: Record<string, unknown> }[];
  error?: string;
}> {
  const fileName = file.name.toLowerCase();
  const validExt = fileName.endsWith('.xlsx') || fileName.endsWith('.xls') || fileName.endsWith('.csv');
  if (!validExt) {
    return {
      sheetName: '',
      sheet: null,
      headers: [],
      rows: [],
      error: `Unsupported file format for "${file.name}". Please upload an Excel (.xlsx, .xls) or CSV (.csv) file.`,
    };
  }

  try {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array', cellDates: true, cellNF: true });
    if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
      return {
        sheetName: '',
        sheet: null,
        headers: [],
        rows: [],
        error: `The file "${file.name}" contains no readable worksheets.`,
      };
    }

    let selectedSheetName = '';
    let selectedSheet: XLSX.WorkSheet | null = null;
    for (const name of workbook.SheetNames) {
      const sheet = workbook.Sheets[name];
      if (sheet && sheet['!ref']) {
        selectedSheetName = name;
        selectedSheet = sheet;
        break;
      }
    }

    if (!selectedSheet) {
      return {
        sheetName: '',
        sheet: null,
        headers: [],
        rows: [],
        error: `The file "${file.name}" appears to be empty.`,
      };
    }

    const matrix = XLSX.utils.sheet_to_json<unknown[]>(selectedSheet, {
      header: 1,
      defval: '',
      blankrows: false,
    });

    if (!matrix || matrix.length === 0) {
      return {
        sheetName: selectedSheetName,
        sheet: selectedSheet,
        headers: [],
        rows: [],
        error: `No rows found in "${file.name}".`,
      };
    }

    let headerRowIndex = 0;
    for (let i = 0; i < Math.min(matrix.length, 10); i++) {
      const nonEmpty = (matrix[i] || []).filter((cell) => String(cell ?? '').trim() !== '');
      if (nonEmpty.length >= 2) {
        headerRowIndex = i;
        break;
      }
    }

    const rawHeaders = (matrix[headerRowIndex] || []).map((h) => String(h ?? '').trim());
    const headers = rawHeaders.filter((h) => h.length > 0);
    if (headers.length === 0) {
      return {
        sheetName: selectedSheetName,
        sheet: selectedSheet,
        headers: [],
        rows: [],
        error: `Could not detect column headers in "${file.name}".`,
      };
    }

    const rows: { excelRowNumber: number; data: Record<string, unknown> }[] = [];
    for (let r = headerRowIndex + 1; r < matrix.length; r++) {
      const rowArr = matrix[r] || [];
      const hasAnyValue = rowArr.some((cell) => String(cell ?? '').trim() !== '');
      if (!hasAnyValue) continue;
      const obj: Record<string, unknown> = {};
      rawHeaders.forEach((h, idx) => {
        if (h) {
          obj[h] = rowArr[idx] ?? '';
        }
      });
      rows.push({
        excelRowNumber: r + 1,
        data: obj,
      });
    }

    if (rows.length === 0) {
      return {
        sheetName: selectedSheetName,
        sheet: selectedSheet,
        headers,
        rows: [],
        error: `Column headers were detected in "${file.name}", but the sheet contains 0 data rows.`,
      };
    }

    return { sheetName: selectedSheetName, sheet: selectedSheet, headers, rows };
  } catch (err) {
    return {
      sheetName: '',
      sheet: null,
      headers: [],
      rows: [],
      error: `Failed to parse "${file.name}": ${err instanceof Error ? err.message : 'Invalid spreadsheet file.'}`,
    };
  }
}

function computeMissingStats(
  headers: string[],
  rows: { data: Record<string, unknown> }[]
): { stats: ColumnMissingStat[]; totalMissing: number } {
  const stats: ColumnMissingStat[] = [];
  let totalMissing = 0;

  for (const col of headers) {
    let missingCount = 0;
    for (const r of rows) {
      if (isBlank(r.data[col])) {
        missingCount++;
      }
    }
    if (missingCount > 0) {
      stats.push({ column: col, missingCount, totalRows: rows.length });
      totalMissing += missingCount;
    }
  }

  stats.sort((a, b) => b.missingCount - a.missingCount);
  return { stats, totalMissing };
}

export async function parseStoreMasterFile(file: File): Promise<ParseResult<StoreMasterRecord>> {
  const { sheetName, sheet, headers, rows, error } = await readSpreadsheetRows(file);
  const emptyQuality: DataQualityReport = {
    totalUploadedRows: 0,
    validRecords: 0,
    invalidRecords: 0,
    invalidRows: [],
    missingValuesByColumn: [],
    totalMissingCells: 0,
    duplicateCount: 0,
    duplicateExamples: [],
    warnings: [],
  };

  if (error) {
    return {
      success: false,
      fileName: file.name,
      sheetName,
      records: [],
      totalRows: 0,
      columnCount: headers.length,
      detectedColumns: headers,
      mappedColumns: {},
      missingRequiredColumns: [],
      currency: { symbol: null, code: null, source: '' },
      quality: emptyQuality,
      errors: [error],
      warnings: [],
    };
  }

  const normalizedMap = new Map<string, string>();
  headers.forEach((h) => {
    const norm = normalizeHeader(h);
    if (norm && !normalizedMap.has(norm)) {
      normalizedMap.set(norm, h);
    }
  });

  const storeIdCol =
    findColumn(normalizedMap, [
      'store_id',
      'storeid',
      'store_code',
      'store_no',
      'store_number',
      'shop_id',
      'id',
    ]) || findColumnByFuzzyIncludes(headers, ['store', 'id']);

  const storeNameCol =
    findColumn(normalizedMap, [
      'store_name',
      'storename',
      'name',
      'location_name',
      'store_title',
      'outlet_name',
      'store',
    ]) || findColumnByFuzzyIncludes(headers, ['store', 'name']);

  const regionCol =
    findColumn(normalizedMap, [
      'region',
      'sales_region',
      'region_name',
      'area',
      'zone',
      'territory',
    ]) || findColumnByFuzzyIncludes(headers, ['region']);

  const cityCol =
    findColumn(normalizedMap, [
      'city',
      'city_name',
      'town',
      'market',
      'municipality',
    ]) || findColumnByFuzzyIncludes(headers, ['city']);

  const formatCol =
    findColumn(normalizedMap, [
      'store_format',
      'format',
      'store_type',
      'type',
      'channel',
      'format_type',
      'store_category',
    ]) || findColumnByFuzzyIncludes(headers, ['format']);

  const targetCol = findColumn(normalizedMap, [
    'weekly_target',
    'sales_target',
    'target_sales',
    'weekly_sales_target',
    'target',
  ]);

  const missingReq: string[] = [];
  if (!storeIdCol) missingReq.push('Store ID');
  if (!regionCol) missingReq.push('Region');
  if (!cityCol) missingReq.push('City');
  if (!formatCol) missingReq.push('Store Format');

  const { stats: missingStats, totalMissing } = computeMissingStats(headers, rows);

  if (missingReq.length > 0) {
    return {
      success: false,
      fileName: file.name,
      sheetName,
      records: [],
      totalRows: rows.length,
      columnCount: headers.length,
      detectedColumns: headers,
      mappedColumns: {},
      missingRequiredColumns: missingReq,
      currency: { symbol: null, code: null, source: '' },
      quality: {
        ...emptyQuality,
        totalUploadedRows: rows.length,
        invalidRecords: rows.length,
        missingValuesByColumn: missingStats,
        totalMissingCells: totalMissing,
      },
      errors: [
        `Missing required column(s) in Store Master: ${missingReq.join(', ')}. Detected columns (${headers.length}): ${headers.join(', ')}.`,
      ],
      warnings: [],
    };
  }

  const records: StoreMasterRecord[] = [];
  const invalidRows: InvalidRowDetail[] = [];
  const seenIds = new Set<string>();
  const duplicateExamples: string[] = [];
  let duplicateCount = 0;

  for (const { excelRowNumber, data } of rows) {
    const rawId = String(data[storeIdCol!] ?? '').trim();
    const normId = normalizeStoreId(rawId);

    if (!normId) {
      invalidRows.push({
        rowIndex: excelRowNumber,
        reason: 'Missing Store ID',
        rawSummary: `Row ${excelRowNumber}: Store ID is blank`,
      });
      continue;
    }

    if (seenIds.has(normId)) {
      duplicateCount++;
      if (duplicateExamples.length < 10) {
        duplicateExamples.push(`${rawId} (Row ${excelRowNumber})`);
      }
      // Deduplicate store master during join prevention: skip duplicate master definitions
      continue;
    }
    seenIds.add(normId);

    const storeNameRaw = storeNameCol ? String(data[storeNameCol] ?? '').trim() : '';
    const region = String(data[regionCol!] ?? '').trim() || 'Unspecified Region';
    const city = String(data[cityCol!] ?? '').trim() || 'Unspecified City';
    const storeFormat = String(data[formatCol!] ?? '').trim() || 'Unspecified Format';
    const targetParsed = targetCol ? parseSafeNumber(data[targetCol]) : { value: null, wasInvalidText: false };

    records.push({
      rowIndex: excelRowNumber,
      storeId: rawId,
      normalizedStoreId: normId,
      storeName: storeNameRaw || rawId,
      region,
      city,
      storeFormat,
      weeklyTargetFromMaster: targetParsed.value,
    });
  }

  const warnings: string[] = [];
  if (!storeNameCol) {
    warnings.push('No "Store Name" column detected; using Store ID as the display name.');
  }
  if (duplicateCount > 0) {
    warnings.push(
      `${duplicateCount} duplicate Store ID row(s) detected in Store Master and deduplicated to prevent join multiplication.`
    );
  }
  if (invalidRows.length > 0) {
    warnings.push(`${invalidRows.length} Store Master row(s) flagged invalid due to missing Store ID.`);
  }
  if (totalMissing > 0) {
    warnings.push(`${totalMissing} blank/missing cell(s) detected across ${missingStats.length} column(s).`);
  }

  if (records.length === 0) {
    return {
      success: false,
      fileName: file.name,
      sheetName,
      records: [],
      totalRows: rows.length,
      columnCount: headers.length,
      detectedColumns: headers,
      mappedColumns: {},
      missingRequiredColumns: [],
      currency: { symbol: null, code: null, source: '' },
      quality: {
        totalUploadedRows: rows.length,
        validRecords: 0,
        invalidRecords: invalidRows.length,
        invalidRows,
        missingValuesByColumn: missingStats,
        totalMissingCells: totalMissing,
        duplicateCount,
        duplicateExamples,
        warnings,
      },
      errors: ['No valid Store Master records were found after validating Store IDs.'],
      warnings,
    };
  }

  const mappedColumns: Record<string, string> = {
    'Store ID': storeIdCol!,
    'Store Name': storeNameCol || '(Fallback to Store ID)',
    Region: regionCol!,
    City: cityCol!,
    'Store Format': formatCol!,
  };
  if (targetCol) mappedColumns['Weekly Target'] = targetCol;

  const currency = detectCurrencyFromSheet(
    sheet,
    headers,
    rows.map((r) => r.data),
    targetCol
  );

  return {
    success: true,
    fileName: file.name,
    sheetName,
    records,
    totalRows: rows.length,
    columnCount: headers.length,
    detectedColumns: headers,
    mappedColumns,
    missingRequiredColumns: [],
    currency,
    quality: {
      totalUploadedRows: rows.length,
      validRecords: records.length,
      invalidRecords: invalidRows.length,
      invalidRows,
      missingValuesByColumn: missingStats,
      totalMissingCells: totalMissing,
      duplicateCount,
      duplicateExamples,
      warnings,
    },
    errors: [],
    warnings,
  };
}

export async function parseWeeklySalesFile(file: File): Promise<ParseResult<WeeklySalesRecord>> {
  const { sheetName, sheet, headers, rows, error } = await readSpreadsheetRows(file);
  const emptyQuality: DataQualityReport = {
    totalUploadedRows: 0,
    validRecords: 0,
    invalidRecords: 0,
    invalidRows: [],
    missingValuesByColumn: [],
    totalMissingCells: 0,
    duplicateCount: 0,
    duplicateExamples: [],
    warnings: [],
  };

  if (error) {
    return {
      success: false,
      fileName: file.name,
      sheetName,
      records: [],
      totalRows: 0,
      columnCount: headers.length,
      detectedColumns: headers,
      mappedColumns: {},
      missingRequiredColumns: [],
      currency: { symbol: null, code: null, source: '' },
      quality: emptyQuality,
      errors: [error],
      warnings: [],
    };
  }

  const normalizedMap = new Map<string, string>();
  headers.forEach((h) => {
    const norm = normalizeHeader(h);
    if (norm && !normalizedMap.has(norm)) {
      normalizedMap.set(norm, h);
    }
  });

  const storeIdCol =
    findColumn(normalizedMap, [
      'store_id',
      'storeid',
      'store_code',
      'store_no',
      'store_number',
      'shop_id',
      'id',
    ]) || findColumnByFuzzyIncludes(headers, ['store', 'id']);

  const weekCol =
    findColumn(normalizedMap, [
      'week',
      'week_id',
      'week_number',
      'week_no',
      'week_start',
      'week_start_date',
      'week_date',
      'sales_week',
      'reporting_week',
      'date',
      'period',
    ]) || findColumnByFuzzyIncludes(headers, ['week']);

  const categoryCol =
    findColumn(normalizedMap, [
      'product_category',
      'category',
      'cat',
      'department',
      'dept',
      'product_line',
      'merchandise_category',
    ]) || findColumnByFuzzyIncludes(headers, ['category']);

  const netSalesCol =
    findColumn(normalizedMap, [
      'net_sales',
      'netsales',
      'net_revenue',
      'sales',
      'revenue',
      'actual_sales',
      'total_sales',
      'sales_amount',
    ]) || findColumnByFuzzyIncludes(headers, ['net', 'sales']);

  const grossSalesCol =
    findColumn(normalizedMap, ['gross_sales', 'grosssales', 'gross_revenue']) ||
    findColumnByFuzzyIncludes(headers, ['gross', 'sales']);

  const targetCol =
    findColumn(normalizedMap, [
      'sales_target',
      'target_sales',
      'weekly_target',
      'target',
      'sales_plan',
      'budget',
      'plan_sales',
      'quota',
    ]) || findColumnByFuzzyIncludes(headers, ['target']);

  const transactionsCol =
    findColumn(normalizedMap, [
      'transactions',
      'transaction_count',
      'txns',
      'num_transactions',
      'orders',
      'order_count',
      'receipts',
      'tickets',
      'bills',
    ]) || findColumnByFuzzyIncludes(headers, ['transaction']);

  const returnCol =
    findColumn(normalizedMap, [
      'return_amount',
      'returns',
      'returned_amount',
      'return_sales',
      'refund_amount',
      'refunds',
      'returns_value',
      'return_value',
    ]) || findColumnByFuzzyIncludes(headers, ['return', 'amount']);

  const discountAmountCol =
    findColumn(normalizedMap, [
      'discount_amount',
      'discounts',
      'discount',
      'total_discount',
      'discount_value',
      'markdown_amount',
      'promo_discount',
    ]) || findColumnByFuzzyIncludes(headers, ['discount', 'amount']);

  const discountRateCol = findColumn(normalizedMap, [
    'discount_rate',
    'discount_pct',
    'discount_percent',
    'discount_percentage',
    'discount_rate_pct',
  ]);

  const stockoutDaysCol =
    findColumn(normalizedMap, [
      'stockout_days',
      'oos_days',
      'out_of_stock_days',
      'days_out_of_stock',
    ]) || findColumnByFuzzyIncludes(headers, ['stockout', 'day']);

  const stockoutEventsCol =
    findColumn(normalizedMap, [
      'stockout_events',
      'stockout_count',
      'stockouts',
      'oos_count',
      'oos_events',
      'stockout_incidents',
      'out_of_stock_count',
    ]) || findColumnByFuzzyIncludes(headers, ['stockout', 'event']);

  const stockoutFlagCol = findColumn(normalizedMap, [
    'stockout_flag',
    'is_stockout',
    'oos_flag',
    'stockout_indicator',
    'out_of_stock',
    'stockout',
  ]);

  const stockoutRiskCol = findColumn(normalizedMap, [
    'stockout_risk',
    'oos_risk',
    'risk_level',
    'stockout_status',
    'inventory_risk',
  ]);

  const stockoutRateCol = findColumn(normalizedMap, [
    'stockout_rate',
    'oos_rate',
    'stockout_pct',
    'oos_pct',
  ]);

  const endingInvCol =
    findColumn(normalizedMap, [
      'ending_inventory',
      'inventory',
      'stock_on_hand',
      'on_hand_qty',
      'soh',
      'closing_stock',
      'inventory_units',
      'closing_inventory',
    ]) || findColumnByFuzzyIncludes(headers, ['inventory']);

  const reorderCol =
    findColumn(normalizedMap, [
      'reorder_point',
      'safety_stock',
      'min_stock',
      'reorder_level',
      'par_level',
      'min_inventory',
    ]) || findColumnByFuzzyIncludes(headers, ['reorder']);

  const unitsSoldCol = findColumn(normalizedMap, [
    'units_sold',
    'qty_sold',
    'quantity_sold',
    'units',
    'quantity',
    'volume',
  ]);

  const missingReq: string[] = [];
  if (!storeIdCol) missingReq.push('Store ID');
  if (!weekCol) missingReq.push('Week');
  if (!categoryCol) missingReq.push('Product Category');
  if (!netSalesCol) missingReq.push('Net Sales');

  const { stats: missingStats, totalMissing } = computeMissingStats(headers, rows);

  if (missingReq.length > 0) {
    return {
      success: false,
      fileName: file.name,
      sheetName,
      records: [],
      totalRows: rows.length,
      columnCount: headers.length,
      detectedColumns: headers,
      mappedColumns: {},
      missingRequiredColumns: missingReq,
      currency: { symbol: null, code: null, source: '' },
      quality: {
        ...emptyQuality,
        totalUploadedRows: rows.length,
        invalidRecords: rows.length,
        missingValuesByColumn: missingStats,
        totalMissingCells: totalMissing,
      },
      errors: [
        `Missing required column(s) in Weekly Sales file: ${missingReq.join(', ')}. Detected columns (${headers.length}): ${headers.join(', ')}.`,
      ],
      warnings: [],
    };
  }

  const records: WeeklySalesRecord[] = [];
  const invalidRows: InvalidRowDetail[] = [];
  const seenCompositeKeys = new Set<string>();
  const duplicateExamples: string[] = [];
  let duplicateCount = 0;
  let invalidNumericCellsCount = 0;

  for (const { excelRowNumber, data } of rows) {
    const rawStoreId = String(data[storeIdCol!] ?? '').trim();
    const normStoreId = normalizeStoreId(rawStoreId);
    const weekParsed = formatWeekAndSortKey(data[weekCol!]);
    const category = String(data[categoryCol!] ?? '').trim();
    const netSalesParsed = parseSafeNumber(data[netSalesCol!]);

    const rowReasons: string[] = [];
    if (!normStoreId) rowReasons.push('Missing Store ID');
    if (!weekParsed.isValid || !weekParsed.label) rowReasons.push('Invalid/missing Week date');
    if (netSalesParsed.value === null) {
      rowReasons.push(netSalesParsed.wasInvalidText ? 'Non-numeric Net Sales' : 'Missing Net Sales');
    }

    if (rowReasons.length > 0) {
      invalidRows.push({
        rowIndex: excelRowNumber,
        reason: rowReasons.join('; '),
        rawSummary: `Row ${excelRowNumber}: Store="${rawStoreId || 'blank'}", Week="${String(data[weekCol!] ?? '').trim() || 'blank'}", NetSales="${String(data[netSalesCol!] ?? '').trim() || 'blank'}"`,
      });
      continue;
    }

    const resolvedCategory = category || 'Uncategorized';
    const compositeKey = `${normStoreId}__${weekParsed.label}__${resolvedCategory.toLowerCase()}`;
    if (seenCompositeKeys.has(compositeKey)) {
      duplicateCount++;
      if (duplicateExamples.length < 10) {
        duplicateExamples.push(`${rawStoreId} / ${weekParsed.label} / ${resolvedCategory} (Row ${excelRowNumber})`);
      }
    }
    seenCompositeKeys.add(compositeKey);

    const grossParsed = grossSalesCol ? parseSafeNumber(data[grossSalesCol]) : { value: null, wasInvalidText: false };
    const targetParsed = targetCol ? parseSafeNumber(data[targetCol]) : { value: null, wasInvalidText: false };
    const txnsParsed = transactionsCol ? parseSafeNumber(data[transactionsCol]) : { value: null, wasInvalidText: false };
    const returnParsed = returnCol ? parseSafeNumber(data[returnCol]) : { value: null, wasInvalidText: false };
    const discAmtParsed = discountAmountCol ? parseSafeNumber(data[discountAmountCol]) : { value: null, wasInvalidText: false };
    const discRateParsed = discountRateCol ? parseSafeNumber(data[discountRateCol]) : { value: null, wasInvalidText: false };
    const oosDaysParsed = stockoutDaysCol ? parseSafeNumber(data[stockoutDaysCol]) : { value: null, wasInvalidText: false };
    const oosEventsParsed = stockoutEventsCol ? parseSafeNumber(data[stockoutEventsCol]) : { value: null, wasInvalidText: false };
    const oosRateParsed = stockoutRateCol ? parseSafeNumber(data[stockoutRateCol]) : { value: null, wasInvalidText: false };
    const invParsed = endingInvCol ? parseSafeNumber(data[endingInvCol]) : { value: null, wasInvalidText: false };
    const reorderParsed = reorderCol ? parseSafeNumber(data[reorderCol]) : { value: null, wasInvalidText: false };
    const unitsParsed = unitsSoldCol ? parseSafeNumber(data[unitsSoldCol]) : { value: null, wasInvalidText: false };

    if (
      grossParsed.wasInvalidText ||
      targetParsed.wasInvalidText ||
      txnsParsed.wasInvalidText ||
      returnParsed.wasInvalidText ||
      discAmtParsed.wasInvalidText
    ) {
      invalidNumericCellsCount++;
    }

    const netSales = Math.max(0, netSalesParsed.value!);
    const grossSales = grossParsed.value !== null ? Math.max(0, grossParsed.value) : null;

    let discountAmount: number | null = null;
    if (discAmtParsed.value !== null) {
      discountAmount = Math.max(0, discAmtParsed.value);
    } else if (grossSales !== null && grossSales >= netSales) {
      discountAmount = Math.max(0, grossSales - netSales);
    } else if (discRateParsed.value !== null && discRateParsed.value >= 0) {
      const pct = discRateParsed.value <= 1 ? discRateParsed.value : discRateParsed.value / 100;
      if (pct < 1) {
        discountAmount = Math.max(0, (netSales * pct) / (1 - pct));
      }
    }

    let stockoutRateRaw = oosRateParsed.value;
    if (stockoutRateRaw !== null && stockoutRateRaw <= 1 && stockoutRateRaw > 0) {
      stockoutRateRaw = stockoutRateRaw * 100;
    }

    records.push({
      rowIndex: excelRowNumber,
      storeId: rawStoreId,
      normalizedStoreId: normStoreId,
      week: weekParsed.label,
      weekSortKey: weekParsed.sortKey,
      category: resolvedCategory,
      netSales,
      grossSales,
      salesTarget: targetParsed.value !== null ? Math.max(0, targetParsed.value) : null,
      transactions: txnsParsed.value !== null ? Math.max(0, txnsParsed.value) : null,
      returnAmount: returnParsed.value !== null ? Math.max(0, returnParsed.value) : null,
      discountAmount,
      stockoutDays: oosDaysParsed.value !== null ? Math.max(0, oosDaysParsed.value) : null,
      stockoutEvents: oosEventsParsed.value !== null ? Math.max(0, oosEventsParsed.value) : null,
      stockoutFlag: stockoutFlagCol ? parseBooleanFlag(data[stockoutFlagCol]) : null,
      stockoutRiskRaw: stockoutRiskCol ? String(data[stockoutRiskCol] ?? '').trim() || null : null,
      stockoutRateRaw,
      endingInventory: invParsed.value,
      reorderPoint: reorderParsed.value,
      unitsSold: unitsParsed.value,
    });
  }

  const warnings: string[] = [];
  if (!targetCol) {
    warnings.push('No Sales Target column found in Weekly Sales file (will fall back to Store Master target if present).');
  }
  if (!transactionsCol) {
    warnings.push('No Transactions column detected; Average Transaction Value will display as N/A.');
  }
  if (!returnCol) {
    warnings.push('No Return Amount column detected; Return Rate cannot be computed.');
  }
  if (!discountAmountCol && !discountRateCol && !grossSalesCol) {
    warnings.push('No Discount Amount or Gross Sales column detected; Discount Rate cannot be computed.');
  }
  if (invalidRows.length > 0) {
    warnings.push(`${invalidRows.length} sales row(s) excluded from totals due to missing/invalid Store ID, Week, or Net Sales (logged in Data Quality).`);
  }
  if (invalidNumericCellsCount > 0) {
    warnings.push(`${invalidNumericCellsCount} row(s) contained non-numeric text in secondary metric columns; treated safely as missing.`);
  }
  if (duplicateCount > 0) {
    warnings.push(`${duplicateCount} duplicate (Store ID + Week + Category) key(s) detected in Weekly Sales.`);
  }
  if (totalMissing > 0) {
    warnings.push(`${totalMissing} blank cell(s) detected across ${missingStats.length} column(s).`);
  }

  if (records.length === 0) {
    return {
      success: false,
      fileName: file.name,
      sheetName,
      records: [],
      totalRows: rows.length,
      columnCount: headers.length,
      detectedColumns: headers,
      mappedColumns: {},
      missingRequiredColumns: [],
      currency: { symbol: null, code: null, source: '' },
      quality: {
        totalUploadedRows: rows.length,
        validRecords: 0,
        invalidRecords: invalidRows.length,
        invalidRows,
        missingValuesByColumn: missingStats,
        totalMissingCells: totalMissing,
        duplicateCount,
        duplicateExamples,
        warnings,
      },
      errors: ['No valid sales records remained after row validation. Inspect Data Quality reasons below.'],
      warnings,
    };
  }

  const mappedColumns: Record<string, string> = {
    'Store ID': storeIdCol!,
    Week: weekCol!,
    'Product Category': categoryCol!,
    'Net Sales': netSalesCol!,
  };
  if (grossSalesCol) mappedColumns['Gross Sales'] = grossSalesCol;
  if (targetCol) mappedColumns['Sales Target'] = targetCol;
  if (transactionsCol) mappedColumns.Transactions = transactionsCol;
  if (returnCol) mappedColumns['Return Amount'] = returnCol;
  if (discountAmountCol) mappedColumns['Discount Amount'] = discountAmountCol;
  else if (discountRateCol) mappedColumns['Discount Rate'] = discountRateCol;
  if (stockoutDaysCol) mappedColumns['Stockout Days'] = stockoutDaysCol;
  if (stockoutEventsCol) mappedColumns['Stockout Events'] = stockoutEventsCol;
  if (stockoutFlagCol) mappedColumns['Stockout Flag'] = stockoutFlagCol;
  if (stockoutRiskCol) mappedColumns['Stockout Risk'] = stockoutRiskCol;
  if (stockoutRateCol) mappedColumns['Stockout Rate'] = stockoutRateCol;
  if (endingInvCol) mappedColumns['Ending Inventory'] = endingInvCol;
  if (reorderCol) mappedColumns['Reorder Point'] = reorderCol;
  if (unitsSoldCol) mappedColumns['Units Sold'] = unitsSoldCol;

  const currency = detectCurrencyFromSheet(
    sheet,
    headers,
    rows.map((r) => r.data),
    netSalesCol
  );

  return {
    success: true,
    fileName: file.name,
    sheetName,
    records,
    totalRows: rows.length,
    columnCount: headers.length,
    detectedColumns: headers,
    mappedColumns,
    missingRequiredColumns: [],
    currency,
    quality: {
      totalUploadedRows: rows.length,
      validRecords: records.length,
      invalidRecords: invalidRows.length,
      invalidRows,
      missingValuesByColumn: missingStats,
      totalMissingCells: totalMissing,
      duplicateCount,
      duplicateExamples,
      warnings,
    },
    errors: [],
    warnings,
  };
}
