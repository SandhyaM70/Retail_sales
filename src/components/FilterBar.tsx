import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Filter, RotateCcw, Search, X } from 'lucide-react';
import { FilterOptions, FilterState } from '../types/retail';

interface FilterBarProps {
  options: FilterOptions;
  filters: FilterState;
  onChange: (next: FilterState) => void;
  onClearAll: () => void;
  filteredCount: number;
  totalCount: number;
}

interface MultiSelectDropdownProps {
  label: string;
  items: { value: string; label: string }[];
  selected: string[];
  onChange: (next: string[]) => void;
  searchable?: boolean;
}

function MultiSelectDropdown({
  label,
  items,
  selected,
  onChange,
  searchable = false,
}: MultiSelectDropdownProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const visibleItems = useMemo(() => {
    if (!searchable || !query.trim()) return items;
    const q = query.trim().toLowerCase();
    return items.filter((i) => i.label.toLowerCase().includes(q));
  }, [items, query, searchable]);

  const selectedSet = useMemo(() => new Set(selected), [selected]);

  const toggle = (val: string) => {
    if (selectedSet.has(val)) {
      onChange(selected.filter((v) => v !== val));
    } else {
      onChange([...selected, val]);
    }
  };

  const buttonSummary =
    selected.length === 0
      ? `All ${label}s`
      : selected.length === 1
        ? items.find((i) => i.value === selected[0])?.label ?? selected[0]
        : `${selected.length} selected`;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
          selected.length > 0
            ? 'border-teal-600 bg-teal-50/60 text-slate-900 font-medium'
            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
        }`}
      >
        <div className="min-w-0 text-left">
          <span className="block text-[10px] font-medium text-slate-500 leading-none mb-1">
            {label}
          </span>
          <span className="block truncate leading-tight">{buttonSummary}</span>
        </div>
        <ChevronDown className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute left-0 mt-1.5 w-64 rounded-xl border border-slate-200 bg-white shadow-lg z-40 p-2">
          <div className="flex items-center justify-between px-2 py-1.5 border-b border-slate-100 text-[11px]">
            <span className="font-semibold text-slate-700">
              {label} ({items.length})
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onChange(items.map((i) => i.value))}
                className="text-blue-800 hover:underline cursor-pointer"
              >
                All
              </button>
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>

          {searchable && items.length > 6 && (
            <div className="relative mt-2 mb-1.5">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Filter ${label.toLowerCase()}...`}
                className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-md border border-slate-200 bg-slate-50 text-slate-800 focus:outline-none focus:bg-white focus:border-blue-600"
              />
            </div>
          )}

          <div className="max-h-52 overflow-y-auto py-1 space-y-0.5">
            {visibleItems.length === 0 ? (
              <p className="text-xs text-slate-400 px-2 py-2">No valid options for current filters</p>
            ) : (
              visibleItems.map((item) => {
                const checked = selectedSet.has(item.value);
                return (
                  <label
                    key={item.value}
                    className={`flex items-center gap-2 px-2 py-1.5 rounded-md text-xs cursor-pointer ${
                      checked ? 'bg-teal-50 text-slate-900 font-medium' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(item.value)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600 cursor-pointer shrink-0"
                    />
                    <span className="truncate" title={item.label}>
                      {item.label}
                    </span>
                  </label>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function FilterBar({
  options,
  filters,
  onChange,
  onClearAll,
  filteredCount,
  totalCount,
}: FilterBarProps) {
  const activeFiltersList: { key: keyof FilterState; label: string; value: string; display: string }[] = [];

  filters.weeks.forEach((v) => activeFiltersList.push({ key: 'weeks', label: 'Week', value: v, display: v }));
  filters.regions.forEach((v) => activeFiltersList.push({ key: 'regions', label: 'Region', value: v, display: v }));
  filters.stores.forEach((v) => {
    const found = options.stores.find((s) => s.id === v);
    activeFiltersList.push({ key: 'stores', label: 'Store', value: v, display: found?.label ?? v });
  });
  filters.cities.forEach((v) => activeFiltersList.push({ key: 'cities', label: 'City', value: v, display: v }));
  filters.storeFormats.forEach((v) => activeFiltersList.push({ key: 'storeFormats', label: 'Format', value: v, display: v }));
  filters.categories.forEach((v) => activeFiltersList.push({ key: 'categories', label: 'Category', value: v, display: v }));

  const removeSingleFilter = (key: keyof FilterState, value: string) => {
    onChange({
      ...filters,
      [key]: filters[key].filter((item) => item !== value),
    });
  };

  return (
    <section aria-label="Dashboard Filters" className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <Filter className="w-3.5 h-3.5 text-[#0F294A]" />
          <span className="font-semibold text-slate-800">Interactive Filters</span>
          <span className="text-slate-400">·</span>
          <span className="font-mono tabular-nums">
            {filteredCount.toLocaleString()} / {totalCount.toLocaleString()} records active
          </span>
        </div>

        <button
          type="button"
          onClick={onClearAll}
          disabled={activeFiltersList.length === 0}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto ${
            activeFiltersList.length > 0
              ? 'bg-slate-100 text-slate-800 hover:bg-slate-200 cursor-pointer'
              : 'bg-slate-50 text-slate-400 cursor-not-allowed'
          }`}
        >
          <RotateCcw className="w-3 h-3" />
          <span>Clear All Filters</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
        <MultiSelectDropdown
          label="Week"
          items={options.weeks.map((w) => ({ value: w, label: w }))}
          selected={filters.weeks}
          onChange={(weeks) => onChange({ ...filters, weeks })}
          searchable
        />
        <MultiSelectDropdown
          label="Region"
          items={options.regions.map((r) => ({ value: r, label: r }))}
          selected={filters.regions}
          onChange={(regions) => onChange({ ...filters, regions })}
        />
        <MultiSelectDropdown
          label="Store"
          items={options.stores.map((s) => ({ value: s.id, label: s.label }))}
          selected={filters.stores}
          onChange={(stores) => onChange({ ...filters, stores })}
          searchable
        />
        <MultiSelectDropdown
          label="City"
          items={options.cities.map((c) => ({ value: c, label: c }))}
          selected={filters.cities}
          onChange={(cities) => onChange({ ...filters, cities })}
          searchable
        />
        <MultiSelectDropdown
          label="Store Format"
          items={options.storeFormats.map((f) => ({ value: f, label: f }))}
          selected={filters.storeFormats}
          onChange={(storeFormats) => onChange({ ...filters, storeFormats })}
        />
        <MultiSelectDropdown
          label="Product Category"
          items={options.categories.map((c) => ({ value: c, label: c }))}
          selected={filters.categories}
          onChange={(categories) => onChange({ ...filters, categories })}
          searchable
        />
      </div>

      {activeFiltersList.length > 0 && (
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500 font-medium">Applied:</span>
          {activeFiltersList.map((f) => (
            <button
              key={`${f.key}-${f.value}`}
              type="button"
              onClick={() => removeSingleFilter(f.key, f.value)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 hover:bg-slate-200 transition-colors cursor-pointer"
              title={`Remove ${f.label}: ${f.display}`}
            >
              <span className="text-slate-500">{f.label}:</span>
              <span className="font-medium">{f.display}</span>
              <X className="w-3 h-3 text-slate-500" />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
