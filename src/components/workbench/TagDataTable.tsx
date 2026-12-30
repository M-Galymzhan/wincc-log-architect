'use client';

import React, { useState, useMemo, useDeferredValue, useCallback, useEffect, useRef } from 'react';
import { Search, X, Trash2, CheckSquare, Filter } from 'lucide-react';
import { Language, TagDataType } from '../../lib/types';
import { useIsPhone } from '../../hooks/useIsPhone';

export interface TableFilterOption {
  value: string;
  label: string;
}

export interface TableFilterDef {
  id: string;
  label: string;
  value: string;
  options: TableFilterOption[];
  onChange: (value: string) => void;
}

export interface TagDataTableColumn<T> {
  key: string;
  header: string;
  widthClass?: string;
  align?: 'left' | 'right' | 'center';
  render: (item: T) => React.ReactNode;
}

interface TagDataTableProps<T extends { id: string }> {
  lang: Language;
  items: T[];
  columns: TagDataTableColumn<T>[];
  getSearchText: (item: T) => string;
  searchPlaceholder?: string;
  filters?: TableFilterDef[];
  emptyMessage: string;
  noMatchMessage?: string;
  rowHeight?: number;
  virtualizeThreshold?: number;
  modeOptions?: TableFilterOption[];
  logOptions?: TableFilterOption[];
  onBulkSetCycle?: (ids: string[], cycleSec: number) => void;
  onBulkSetMode?: (ids: string[], mode: string) => void;
  onBulkSetDataType?: (ids: string[], dataType: TagDataType) => void;
  onBulkSetLog?: (ids: string[], logId: string) => void;
  onBulkDelete?: (ids: string[]) => void;
  toolbarExtra?: React.ReactNode;
}

/** Longer lists scroll inside the table, so the sections below it stay within reach. */
export const MAX_OPEN_ROWS = 8;

const DATA_TYPES: TagDataType[] = ['Real', 'LReal', 'DInt', 'Int', 'Bool', 'String'];

export function TagDataTable<T extends { id: string }>({
  lang,
  items,
  columns,
  getSearchText,
  searchPlaceholder,
  filters = [],
  emptyMessage,
  noMatchMessage,
  rowHeight: tableRowHeight = 56,
  virtualizeThreshold = 80,
  modeOptions,
  logOptions,
  onBulkSetCycle,
  onBulkSetMode,
  onBulkSetDataType,
  onBulkSetLog,
  onBulkDelete,
  toolbarExtra,
}: TagDataTableProps<T>) {
  const isPhone = useIsPhone();
  // On a phone a row is a card: name line, then the other columns in pairs
  const rowHeight = isPhone ? 90 + Math.ceil((columns.length - 2) / 2) * 72 : tableRowHeight;
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search.trim().toLowerCase());
  const [selectedSet, setSelectedSet] = useState<Set<string>>(() => new Set());
  /** Scroll position is valid only for the filter it was recorded with. */
  const [scroll, setScroll] = useState({ key: '', top: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  // Bulk-edit inline inputs
  const [bulkCycleDraft, setBulkCycleDraft] = useState('1');
  const [bulkModeValue, setBulkModeValue] = useState('');
  const [bulkTypeValue, setBulkTypeValue] = useState('');
  const [bulkLogValue, setBulkLogValue] = useState('');

  const filteredItems = useMemo(() => {
    if (!deferredSearch) return items;
    return items.filter((item) => getSearchText(item).toLowerCase().includes(deferredSearch));
  }, [items, deferredSearch, getSearchText]);

  const itemIdSet = useMemo(() => new Set(items.map((i) => i.id)), [items]);

  // Prune stale selected IDs automatically without effect setState
  const activeSelectedIds = useMemo(() => {
    const out: string[] = [];
    selectedSet.forEach((id) => {
      if (itemIdSet.has(id)) out.push(id);
    });
    return out;
  }, [selectedSet, itemIdSet]);

  const activeSelectedSet = useMemo(() => new Set(activeSelectedIds), [activeSelectedIds]);

  const allFilteredSelected =
    filteredItems.length > 0 && filteredItems.every((item) => activeSelectedSet.has(item.id));

  const toggleAllFiltered = useCallback(() => {
    setSelectedSet((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        filteredItems.forEach((item) => next.delete(item.id));
      } else {
        filteredItems.forEach((item) => next.add(item.id));
      }
      return next;
    });
  }, [allFilteredSelected, filteredItems]);

  const toggleRow = useCallback((id: string) => {
    setSelectedSet((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedSet(new Set());
  }, []);

  const handleResetFilters = () => {
    setSearch('');
    filters.forEach((f) => f.onChange('all'));
  };

  const hasActiveFilter =
    search.trim().length > 0 || filters.some((f) => f.value !== 'all' && f.value !== '');

  const isVirtualized = filteredItems.length > virtualizeThreshold;
  const viewportHeight = 520;
  const overscan = 8;

  const filterKey = [deferredSearch, ...filters.map((f) => f.value)].join('\u0000');
  const maxScrollTop = Math.max(0, filteredItems.length * rowHeight - viewportHeight + rowHeight);
  const scrollTop = scroll.key === filterKey ? Math.min(scroll.top, maxScrollTop) : 0;

  // A new filter starts from the first row; otherwise the table could show an empty window
  useEffect(() => {
    if (containerRef.current) containerRef.current.scrollTop = 0;
  }, [filterKey]);

  const { visibleItems, topSpacerHeight, bottomSpacerHeight } = useMemo(() => {
    if (!isVirtualized) {
      return { visibleItems: filteredItems, topSpacerHeight: 0, bottomSpacerHeight: 0 };
    }
    const startIdx = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
    const visibleCount = Math.ceil(viewportHeight / rowHeight) + overscan * 2;
    const endIdx = Math.min(filteredItems.length, startIdx + visibleCount);

    return {
      visibleItems: filteredItems.slice(startIdx, endIdx),
      topSpacerHeight: startIdx * rowHeight,
      bottomSpacerHeight: Math.max(0, (filteredItems.length - endIdx) * rowHeight),
    };
  }, [isVirtualized, filteredItems, scrollTop, rowHeight]);

  const hasSelectionSupport = Boolean(
    onBulkDelete || onBulkSetCycle || onBulkSetMode || onBulkSetDataType || onBulkSetLog
  );
  const totalCols = columns.length + (hasSelectionSupport ? 1 : 0);

  return (
    <div className="space-y-3">
      {/* Search, Filters & Actions Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center gap-2.5 justify-between">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
          <div className="relative flex-1 min-w-[180px] max-w-sm">
            <Search
              className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                searchPlaceholder ||
                (lang === 'ru' ? 'Поиск по имени или описанию...' : 'Search by name or description...')
              }
              aria-label={lang === 'ru' ? 'Поиск тегов' : 'Search tags'}
              className="w-full min-h-[40px] pl-9 pr-8 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label={lang === 'ru' ? 'Очистить поиск' : 'Clear search'}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {filters.map((f) => (
            <div key={f.id} className="inline-flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 hidden sm:block" aria-hidden="true" />
              <select
                aria-label={f.label}
                value={f.value}
                onChange={(e) => f.onChange(e.target.value)}
                className="min-h-[40px] px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-800 dark:text-slate-200"
              >
                {f.options.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          ))}

          {hasActiveFilter && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="min-h-[36px] px-2.5 py-1 text-xs font-medium text-[#00646E] dark:text-[#22C4D6] hover:underline cursor-pointer"
            >
              {lang === 'ru' ? 'Сбросить фильтры' : 'Reset filters'}
            </button>
          )}
        </div>

        {toolbarExtra && <div className="flex flex-wrap items-center gap-2">{toolbarExtra}</div>}
      </div>

      {/* Bulk Edit Bar (only visible when rows are checked) */}
      {hasSelectionSupport && activeSelectedIds.length > 0 && (
        <div
          role="region"
          aria-label={lang === 'ru' ? 'Массовое редактирование' : 'Bulk edit selected tags'}
          className="p-3 rounded-lg border border-[#00646E] dark:border-[#22C4D6] bg-[#E6F4F5] dark:bg-[#00646E]/20 flex flex-wrap items-center gap-2.5 text-xs"
        >
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
            <CheckSquare className="w-4 h-4 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
            {lang === 'ru'
              ? `Выбрано: ${activeSelectedIds.length}`
              : `Selected: ${activeSelectedIds.length}`}
          </span>

          {onBulkSetCycle && (
            <div className="inline-flex items-center gap-1">
              <input
                type="text"
                inputMode="decimal"
                value={bulkCycleDraft}
                onChange={(e) => setBulkCycleDraft(e.target.value)}
                aria-label={lang === 'ru' ? 'Цикл для выбранных (сек)' : 'Bulk cycle (sec)'}
                className="w-16 min-h-[34px] px-2 py-1 font-mono num-tabular rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={() => {
                  const num = parseFloat(bulkCycleDraft.replace(',', '.'));
                  if (Number.isFinite(num) && num > 0) {
                    onBulkSetCycle(activeSelectedIds, num);
                  }
                }}
                className="min-h-[34px] px-2.5 py-1 rounded bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {lang === 'ru' ? 'Задать цикл (с)' : 'Set cycle (s)'}
              </button>
            </div>
          )}

          {onBulkSetMode && modeOptions && (
            <select
              aria-label={lang === 'ru' ? 'Режим для выбранных' : 'Set mode for selected'}
              value={bulkModeValue}
              onChange={(e) => {
                if (e.target.value) {
                  onBulkSetMode(activeSelectedIds, e.target.value);
                  setBulkModeValue('');
                }
              }}
              className="min-h-[34px] px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0D1524] text-slate-800 dark:text-slate-100"
            >
              <option value="">{lang === 'ru' ? 'Сменить режим...' : 'Set mode...'}</option>
              {modeOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          )}

          {onBulkSetDataType && (
            <select
              aria-label={lang === 'ru' ? 'Тип данных для выбранных' : 'Set data type for selected'}
              value={bulkTypeValue}
              onChange={(e) => {
                if (e.target.value) {
                  onBulkSetDataType(activeSelectedIds, e.target.value as TagDataType);
                  setBulkTypeValue('');
                }
              }}
              className="min-h-[34px] px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0D1524] text-slate-800 dark:text-slate-100"
            >
              <option value="">{lang === 'ru' ? 'Сменить тип...' : 'Set type...'}</option>
              {DATA_TYPES.map((dt) => (
                <option key={dt} value={dt}>
                  {dt}
                </option>
              ))}
            </select>
          )}

          {onBulkSetLog && logOptions && logOptions.length > 0 && (
            <select
              aria-label={lang === 'ru' ? 'Журнал для выбранных' : 'Assign log for selected'}
              value={bulkLogValue}
              onChange={(e) => {
                if (e.target.value) {
                  onBulkSetLog(activeSelectedIds, e.target.value);
                  setBulkLogValue('');
                }
              }}
              className="min-h-[34px] px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0D1524] text-slate-800 dark:text-slate-100"
            >
              <option value="">{lang === 'ru' ? 'Назначить журнал...' : 'Assign log...'}</option>
              {logOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          )}

          <div className="flex items-center gap-2 ml-auto">
            {onBulkDelete && (
              <button
                type="button"
                onClick={() => {
                  onBulkDelete(activeSelectedIds);
                  clearSelection();
                }}
                className="min-h-[34px] px-2.5 py-1 rounded bg-red-600 hover:bg-red-700 text-white font-medium inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lang === 'ru' ? 'Удалить' : 'Delete'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={clearSelection}
              className="min-h-[34px] px-2 py-1 rounded text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-slate-800 cursor-pointer"
            >
              {lang === 'ru' ? 'Снять выбор' : 'Clear'}
            </button>
          </div>
        </div>
      )}

      {/* Status Meta Line */}
      <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
        <span>
          {lang === 'ru'
            ? `Показано строк: ${filteredItems.length} из ${items.length}`
            : `Showing ${filteredItems.length} of ${items.length} rows`}
        </span>
        {isVirtualized && (
          <span className="font-mono text-[11px] text-[#00646E] dark:text-[#22C4D6]">
            {lang === 'ru' ? 'Виртуализация активна' : 'Windowed rendering active'}
          </span>
        )}
      </div>

      {/* Table Surface */}
      <div
        className={`rounded-lg border border-slate-200 dark:border-slate-800 relative overflow-x-auto bg-white dark:bg-[#111827] ${
          filteredItems.length > MAX_OPEN_ROWS ? 'max-h-[70svh] md:max-h-[520px] overflow-y-auto' : ''
        }`}
        ref={containerRef}
        onScroll={(e) => {
          const top = e.currentTarget.scrollTop;
          setScroll((prev) => (prev.key === filterKey && prev.top === top ? prev : { key: filterKey, top }));
        }}
      >
        <table className="card-table w-full text-left border-collapse text-xs">
          <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-[#0D1524] border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
            <tr>
              {hasSelectionSupport && (
                <th scope="col" className="card-keep w-10 px-3 py-2.5">
                  <label className="flex items-center gap-2 font-semibold">
                    <input
                      type="checkbox"
                      checked={allFilteredSelected}
                      onChange={toggleAllFiltered}
                      aria-label={lang === 'ru' ? 'Выбрать все строки' : 'Select all filtered rows'}
                      className="w-4 h-4 accent-[#00646E] cursor-pointer"
                    />
                    <span className="md:hidden">{lang === 'ru' ? 'Выбрать все' : 'Select all'}</span>
                  </label>
                </th>
              )}
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={`px-2 py-2.5 font-semibold whitespace-nowrap ${col.widthClass || ''} ${
                    col.align === 'right'
                      ? 'text-right'
                      : col.align === 'center'
                        ? 'text-center'
                        : 'text-left'
                  }`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
            {filteredItems.length === 0 ? (
              <tr>
                <td colSpan={totalCols} className="px-4 py-8 text-center text-sm text-slate-600 dark:text-slate-400">
                  {items.length === 0
                    ? emptyMessage
                    : noMatchMessage ||
                      (lang === 'ru'
                        ? 'Ни один тег не соответствует фильтру.'
                        : 'No tags match the current filter.')}
                </td>
              </tr>
            ) : (
              <>
                {topSpacerHeight > 0 && (
                  <tr aria-hidden="true">
                    <td colSpan={totalCols} style={{ height: `${topSpacerHeight}px`, padding: 0 }} />
                  </tr>
                )}
                {visibleItems.map((item) => {
                  const checked = activeSelectedSet.has(item.id);
                  return (
                    <tr
                      key={item.id}
                      data-card
                      style={isVirtualized ? { height: `${rowHeight}px` } : undefined}
                      className={`transition-colors ${
                        checked
                          ? 'bg-[#E6F4F5]/70 dark:bg-[#00646E]/15'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      {hasSelectionSupport && (
                        <td data-cell="select" className="px-3 py-2 align-middle">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleRow(item.id)}
                            aria-label={lang === 'ru' ? 'Выбрать тег' : 'Select tag'}
                            className="w-4 h-4 accent-[#00646E] cursor-pointer"
                          />
                        </td>
                      )}
                      {columns.map((col, index) => (
                        <td
                          key={col.key}
                          data-cell={index === 0 ? 'title' : col.key === 'actions' ? 'actions' : undefined}
                          data-label={col.header}
                          className={`px-2 py-2 align-middle ${col.widthClass || ''} ${
                            col.align === 'right'
                              ? 'text-right'
                              : col.align === 'center'
                                ? 'text-center'
                                : 'text-left'
                          }`}
                        >
                          {col.render(item)}
                        </td>
                      ))}
                    </tr>
                  );
                })}
                {bottomSpacerHeight > 0 && (
                  <tr aria-hidden="true">
                    <td colSpan={totalCols} style={{ height: `${bottomSpacerHeight}px`, padding: 0 }} />
                  </tr>
                )}
              </>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
