'use client';

import React from 'react';
import { Copy, Check, Table2 } from 'lucide-react';
import {
  CalculatedComfortLogItem,
  CalculatedLogItem,
  Language,
  UnifiedStorageBackend,
} from '../../lib/types';
import {
  formatCompactSize,
  formatGb,
  formatSegmentHuman,
  formatTiaDaysSpan,
  formatTiaTimeSpan,
} from '../../lib/calculator/sizingHelpers';
import { formatRetention } from '../../lib/calculator/common';
import { WorstCase } from '../../lib/calculator/worstCase';
import { useCopyFeedback } from '../../hooks/useCopyFeedback';

interface UnifiedLogSpecTableProps {
  lang: Language;
  logItems: CalculatedLogItem[];
  storageBackend: UnifiedStorageBackend;
  totalSegments: number;
  recommendedSegments: number;
  sqlLdfGb: number;
  totalStorageUsedMb: number;
  storageOccupancyPct: number;
  mountPath: string;
  /** Worst case of the data logs by log id. */
  worst: Map<string, WorstCase>;
  onCopyToast?: () => void;
}

export const UnifiedLogSpecTable: React.FC<UnifiedLogSpecTableProps> = React.memo(
  ({
    lang,
    logItems,
    storageBackend,
    totalSegments,
    recommendedSegments,
    sqlLdfGb,
    totalStorageUsedMb,
    storageOccupancyPct,
    mountPath,
    worst,
    onCopyToast,
  }) => {
    const { copiedId, copyText } = useCopyFeedback();
    const isMssql = storageBackend === 'mssql';
    const activeLogs = logItems.filter((item) => item.enabled);

    if (activeLogs.length === 0) return null;

    const handleCopy = (id: string, value: string) => {
      copyText(value, id);
      onCopyToast?.();
    };

    const getWorst = (item: CalculatedLogItem) => {
      const largest = worst.get(item.id);
      return largest && largest.sizeMb > item.totalLogMb ? largest : undefined;
    };
    const hasWorst = activeLogs.some(getWorst);
    const unlimitedTags = activeLogs.reduce((sum, item) => sum + (worst.get(item.id)?.unlimitedTags ?? 0), 0);
    /** Second value of a cell: copies the worst case. */
    const worstButton = (id: string, sizeMb: number, titleRu: string, titleEn: string) => (
      <button
        type="button"
        onClick={() => handleCopy(id, String(Math.ceil(sizeMb)))}
        title={lang === 'ru' ? titleRu : titleEn}
        className="mt-1 min-h-6 inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-amber-800 dark:text-amber-300 hover:underline cursor-pointer"
      >
        <span>
          {lang === 'ru' ? 'худший' : 'worst'} {Math.ceil(sizeMb).toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US')}{' '}
          {lang === 'ru' ? 'МБ' : 'MB'}
        </span>
        {copiedId === id ? (
          <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
        ) : (
          <Copy className="w-3 h-3 opacity-60" aria-hidden="true" />
        )}
      </button>
    );

    const copyRowSummary = (item: CalculatedLogItem) => {
      const largest = getWorst(item);
      const segSpan = formatTiaTimeSpan(item.segmentHours);
      const logSpan = formatTiaDaysSpan(item.retentionDays);
      const lines = [
        `[${item.name}]`,
        `Maximum segment size (MB): ${Math.ceil(item.sqliteSegmentMb)}`,
        `Maximum log size (MB): ${Math.ceil(item.totalLogMb)}`,
        ...(largest
          ? [
              `Maximum segment size, worst case (MB): ${Math.ceil(largest.segmentMb)}`,
              `Maximum log size, worst case (MB): ${Math.ceil(largest.sizeMb)}`,
            ]
          : []),
        `Segment time period: ${segSpan}`,
        `Log time period: ${logSpan}`,
        `Storage location: ${mountPath}`,
      ].join('\n');
      handleCopy(`row-${item.id}`, lines);
    };

    return (
      <section className="workbench-panel p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Table2 className="w-4 h-4 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'ru'
                ? 'Уставки по каждому журналу для TIA Portal'
                : 'Per-Log TIA Portal Sizing Parameters'}
            </h2>
          </div>
          <span className="text-xs font-mono text-slate-600 dark:text-slate-400">
            {isMssql ? 'MS SQL (.mdf + 25% .ldf)' : lang === 'ru' ? 'SQLite WAL (шаг 4 МБ)' : 'SQLite WAL (4 MB step)'}
          </span>
        </div>

        <div className="relative overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left text-xs min-w-[680px]">
            <thead className="bg-slate-100 dark:bg-[#0D1524] border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
              <tr>
                <th scope="col" className="px-3 py-2 font-semibold">
                  {lang === 'ru' ? 'Журнал (TIA)' : 'Log Name (TIA)'}
                </th>
                <th scope="col" className="px-3 py-2 font-semibold">
                  {lang === 'ru' ? 'Нагрузка' : 'Load'}
                </th>
                <th scope="col" className="px-3 py-2 font-semibold">
                  {isMssql
                    ? lang === 'ru'
                      ? '1 сегмент .mdf'
                      : 'Single .mdf'
                    : lang === 'ru'
                      ? 'Max segment (4 МБ)'
                      : 'Max segment (4 MB)'}
                </th>
                <th scope="col" className="px-3 py-2 font-semibold">
                  {lang === 'ru' ? 'Max log size' : 'Max log size'}
                </th>
                <th scope="col" className="px-3 py-2 font-semibold">
                  {lang === 'ru' ? 'Сегмент / Хранение (TIA)' : 'Segment / Log Period (TIA)'}
                </th>
                <th scope="col" className="px-3 py-2 font-semibold text-right">
                  {lang === 'ru' ? 'Сегментов' : 'Segments'}
                </th>
                <th scope="col" className="px-2 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {activeLogs.map((item) => {
                const largest = getWorst(item);
                const segUnder3 = !isMssql && item.entriesPerDay > 0 && item.totalSegments < 3;
                const segValueToCopy = String(Math.ceil(item.sqliteSegmentMb));
                const logValueToCopy = String(Math.ceil(item.totalLogMb));
                const categoryBadge =
                  item.category === 'data'
                    ? 'bg-[#E6F4F5] dark:bg-[#00646E]/30 text-[#00646E] dark:text-[#22C4D6]'
                    : item.category === 'alarm'
                      ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300'
                      : 'bg-sky-100 dark:bg-sky-950/60 text-sky-900 dark:text-sky-300';

                return (
                  <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2.5">
                      <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                        {item.name}
                      </div>
                      <span className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[11px] font-semibold ${categoryBadge}`}>
                        {item.category === 'data'
                          ? 'Data Log'
                          : item.category === 'alarm'
                            ? 'Alarm Log'
                            : 'Audit Trail'}
                      </span>
                    </td>

                    <td className="px-3 py-2.5 font-mono num-tabular text-slate-700 dark:text-slate-300">
                      {item.category === 'data' && item.tagCount !== undefined && (
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {item.tagCount.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US')}{' '}
                          {lang === 'ru' ? 'тег.' : 'tags'}
                        </div>
                      )}
                      <div className="text-xs text-slate-600 dark:text-slate-400">
                        {item.entriesPerDay.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US')}{' '}
                        {lang === 'ru' ? 'зап/сут' : 'rec/d'}
                      </div>
                    </td>

                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => handleCopy(`seg-${item.id}`, segValueToCopy)}
                        title={lang === 'ru' ? 'Копировать Max segment size (MB)' : 'Copy Max segment size (MB)'}
                        className={`inline-flex items-center gap-1.5 font-mono num-tabular font-bold px-2 py-1 rounded border transition-colors cursor-pointer ${
                          item.expressSegmentExceeded
                            ? 'border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1524] text-[#00646E] dark:text-[#22C4D6] hover:border-[#00646E]'
                        }`}
                      >
                        <span>
                          {isMssql && item.segmentMdfGb !== undefined
                            ? formatGb(item.segmentMdfGb, lang)
                            : `${item.sqliteSegmentMb.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US')} ${lang === 'ru' ? 'МБ' : 'MB'}`}
                        </span>
                        {copiedId === `seg-${item.id}` ? (
                          <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3 h-3 opacity-60" aria-hidden="true" />
                        )}
                      </button>
                      {largest && largest.segmentMb > item.sqliteSegmentMb && (
                        <div>
                          {worstButton(
                            `wseg-${item.id}`,
                            largest.segmentMb,
                            'Копировать Max segment size для худшего случая (MB)',
                            'Copy Max segment size for the worst case (MB)'
                          )}
                        </div>
                      )}
                    </td>

                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => handleCopy(`log-${item.id}`, logValueToCopy)}
                        title={lang === 'ru' ? 'Копировать Max log size (MB)' : 'Copy Max log size (MB)'}
                        className={`inline-flex items-center gap-1.5 font-mono num-tabular font-semibold px-2 py-1 rounded border transition-colors cursor-pointer ${
                          item.logLimitExceeded
                            ? 'border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1524] text-slate-900 dark:text-slate-100 hover:border-[#00646E]'
                        }`}
                      >
                        <span>{formatCompactSize(item.totalLogMb, lang)}</span>
                        {copiedId === `log-${item.id}` ? (
                          <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3 h-3 opacity-60" aria-hidden="true" />
                        )}
                      </button>
                      <div className="text-xs font-mono num-tabular text-slate-600 dark:text-slate-400 mt-0.5">
                        {Math.round(item.totalLogMb).toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US')} {lang === 'ru' ? 'МБ' : 'MB'} ({item.storageOccupancyPct.toFixed(1)}%)
                      </div>
                      {largest &&
                        worstButton(
                          `wlog-${item.id}`,
                          largest.sizeMb,
                          'Копировать Max log size для худшего случая (MB)',
                          'Copy Max log size for the worst case (MB)'
                        )}
                    </td>

                    <td className="px-3 py-2.5 font-mono num-tabular">
                      <div className="text-slate-900 dark:text-slate-100">
                        {formatTiaTimeSpan(item.segmentHours)}{' '}
                        <span className="text-slate-600 dark:text-slate-400 font-sans">
                          · {formatSegmentHuman(item.segmentHours, lang)}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-400">
                        {formatTiaDaysSpan(item.retentionDays)} ({item.retentionDays}{' '}
                        {lang === 'ru' ? 'дн' : 'd'})
                      </div>
                    </td>

                    <td className="px-3 py-2.5 text-right font-mono num-tabular font-semibold">
                      <span
                        className={
                          segUnder3
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }
                      >
                        {item.totalSegments.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US')}
                      </span>
                    </td>

                    <td className="px-2 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => copyRowSummary(item)}
                        aria-label={
                          lang === 'ru'
                            ? `Копировать все свойства TIA для ${item.name}`
                            : `Copy all TIA properties for ${item.name}`
                        }
                        title={
                          lang === 'ru'
                            ? 'Копировать блок свойств TIA для этого журнала'
                            : 'Copy all TIA properties for this log'
                        }
                        className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
                      >
                        {copiedId === `row-${item.id}` ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="bg-slate-50 dark:bg-[#0D1524] border-t border-slate-200 dark:border-slate-800 font-mono num-tabular">
              <tr>
                <td colSpan={3} className="px-3 py-2 font-sans font-semibold text-slate-800 dark:text-slate-200">
                  {lang === 'ru' ? 'Итого по всем активным журналам' : 'Total across all enabled logs'}
                  {isMssql && sqlLdfGb > 0
                    ? ` (+ LDF ${formatGb(sqlLdfGb, lang)})`
                    : ''}
                </td>
                <td className="px-3 py-2 font-bold text-[#00646E] dark:text-[#22C4D6]">
                  {formatCompactSize(totalStorageUsedMb, lang)} ({storageOccupancyPct.toFixed(1)}%)
                </td>
                <td className="px-3 py-2 text-xs text-slate-600 dark:text-slate-400">{mountPath}</td>
                <td colSpan={2} className="px-3 py-2 text-right whitespace-nowrap">
                  <span
                    title={
                      lang === 'ru'
                        ? `Siemens рекомендует не больше ${recommendedSegments} сегментов во всех журналах`
                        : `Siemens recommends at most ${recommendedSegments} segments in all logs`
                    }
                    className={
                      totalSegments > recommendedSegments
                        ? 'font-bold text-amber-700 dark:text-amber-400'
                        : 'text-slate-700 dark:text-slate-300'
                    }
                  >
                    {totalSegments.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US')} {lang === 'ru' ? 'сегм.' : 'segs'}
                  </span>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
        {hasWorst && (
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {lang === 'ru'
              ? 'Худший случай: теги пишут так часто, как позволяют цикл и Min. time. Для Maximum log size надёжнее он, если хватает места на носителе.'
              : 'Worst case: tags write as often as their cycle and Min. time allow. It is the safer Maximum log size if the medium has room for it.'}
            {unlimitedTags > 0 &&
              (lang === 'ru'
                ? ` Тегов, частоту которых настройки не ограничивают: ${unlimitedTags.toLocaleString('ru-RU')}. Они посчитаны как обычно.`
                : ` Tags whose settings do not limit the rate: ${unlimitedTags.toLocaleString('en-US')}. They count with the usual rate.`)}
          </p>
        )}
      </section>
    );
  }
);

UnifiedLogSpecTable.displayName = 'UnifiedLogSpecTable';

interface ComfortLogSpecTableProps {
  lang: Language;
  logItems: CalculatedComfortLogItem[];
  totalStorageUsedMb: number;
  storageOccupancyPct: number;
  totalSegmentsAcrossAllLogs: number;
  maxAllowedTotalSegments: number;
  onCopyToast?: () => void;
}

export const ComfortLogSpecTable: React.FC<ComfortLogSpecTableProps> = React.memo(
  ({
    lang,
    logItems,
    totalStorageUsedMb,
    storageOccupancyPct,
    totalSegmentsAcrossAllLogs,
    maxAllowedTotalSegments,
    onCopyToast,
  }) => {
    const { copiedId, copyText } = useCopyFeedback();
    const activeLogs = logItems.filter((item) => item.enabled);
    if (activeLogs.length === 0) return null;

    const handleCopy = (id: string, value: string) => {
      copyText(value, id);
      onCopyToast?.();
    };

    return (
      <section className="workbench-panel p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Table2 className="w-4 h-4 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'ru'
                ? 'Уставки файлов журналов для TIA Portal (Historical Data)'
                : 'Per-Log TIA Portal Parameters (Historical Data)'}
            </h2>
          </div>
          <span className="text-xs font-mono num-tabular text-slate-600 dark:text-slate-400">
            {totalSegmentsAcrossAllLogs} / {maxAllowedTotalSegments} {lang === 'ru' ? 'сегм.' : 'segs'}
          </span>
        </div>

        <div className="relative overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left text-xs min-w-[660px]">
            <thead className="bg-slate-100 dark:bg-[#0D1524] border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
              <tr>
                <th scope="col" className="px-3 py-2 font-semibold">{lang === 'ru' ? 'Журнал' : 'Log Name'}</th>
                <th scope="col" className="px-3 py-2 font-semibold">{lang === 'ru' ? 'Зап. в сегменте' : 'Records / segment'}</th>
                <th scope="col" className="px-3 py-2 font-semibold">{lang === 'ru' ? 'Сегментов' : 'Segments'}</th>
                <th scope="col" className="px-3 py-2 font-semibold">{lang === 'ru' ? 'Итого / 1 сегмент' : 'Total / segment'}</th>
                <th scope="col" className="px-3 py-2 font-semibold">{lang === 'ru' ? 'Реально хранится' : 'Really kept'}</th>
                <th scope="col" className="px-3 py-2 font-semibold">{lang === 'ru' ? 'Путь' : 'Path'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono num-tabular">
              {activeLogs.map((item) => {
                const shortRetention =
                  item.entriesPerDay > 0 && item.actualRetentionDays < item.retentionDays * 0.999;
                return (
                  <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">{item.name}</div>
                      <div className="text-[11px] font-sans text-slate-600 dark:text-slate-400">
                        {lang === 'ru' ? item.categoryNameRu : item.categoryNameEn} · {item.format.toUpperCase()}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => handleCopy(`crec-${item.id}`, String(item.recordsPerLog))}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded border cursor-pointer ${
                          item.exceededRecordsLimit
                            ? 'border-red-300 dark:border-red-800 text-red-700 dark:text-red-300'
                            : 'border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 hover:border-[#00646E]'
                        }`}
                      >
                        <span>{item.recordsPerLog.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US')}</span>
                        {copiedId === `crec-${item.id}` ? (
                          <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3 h-3 opacity-60" aria-hidden="true" />
                        )}
                      </button>
                    </td>
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => handleCopy(`cfiles-${item.id}`, String(item.recommendedLogFiles))}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 font-bold text-[#00646E] dark:text-[#22C4D6] hover:border-[#00646E] cursor-pointer"
                      >
                        <span>{item.recommendedLogFiles}</span>
                        {copiedId === `cfiles-${item.id}` ? (
                          <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3 h-3 opacity-60" aria-hidden="true" />
                        )}
                      </button>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {formatCompactSize(item.totalLogMb, lang)}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-400">
                        {formatCompactSize(item.fileSizeMb, lang)} / {lang === 'ru' ? 'сегмент' : 'segment'}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={
                          shortRetention
                            ? item.retentionLimited
                              ? 'font-semibold text-red-700 dark:text-red-400'
                              : 'font-semibold text-amber-700 dark:text-amber-400'
                            : 'text-slate-800 dark:text-slate-200'
                        }
                      >
                        {formatRetention(item.actualRetentionDays, lang)}
                      </span>
                      {shortRetention && (
                        <span className="text-slate-600 dark:text-slate-400">
                          {' '}
                          {lang === 'ru' ? `из ${item.retentionDays} дн` : `of ${item.retentionDays} d`}
                        </span>
                      )}
                      <div className="text-[11px] font-sans text-slate-600 dark:text-slate-400">
                        {item.logMethod === 'circular'
                          ? lang === 'ru'
                            ? 'кольцевой'
                            : 'circular'
                          : lang === 'ru'
                            ? 'сегмент.'
                            : 'segmented'}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-600 dark:text-slate-400 truncate max-w-[160px]">
                      {item.path}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="bg-slate-50 dark:bg-[#0D1524] border-t border-slate-200 dark:border-slate-800 font-mono num-tabular">
              <tr>
                <td colSpan={3} className="px-3 py-2 font-sans font-semibold text-slate-800 dark:text-slate-200">
                  {lang === 'ru' ? 'Итого по всем активным журналам' : 'Total across all enabled logs'}
                </td>
                <td className="px-3 py-2 font-bold text-[#00646E] dark:text-[#22C4D6]">
                  {formatCompactSize(totalStorageUsedMb, lang)} ({storageOccupancyPct.toFixed(1)}%)
                </td>
                <td colSpan={2} className="px-3 py-2 text-right text-xs text-slate-600 dark:text-slate-400">
                  {totalSegmentsAcrossAllLogs} / {maxAllowedTotalSegments} {lang === 'ru' ? 'сегм.' : 'segs'}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    );
  }
);

ComfortLogSpecTable.displayName = 'ComfortLogSpecTable';
