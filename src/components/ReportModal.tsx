'use client';

import React, { useState } from 'react';
import {
  ActiveTab,
  Language,
  UnifiedResult,
  UnifiedConfig,
  ComfortResult,
  ComfortConfig,
  ProfessionalResult,
  ProfessionalConfig,
} from '../lib/types';
import { translations, formatPlural } from '../lib/i18n';
import { Printer, FileText, CheckCircle2, Cpu, HardDrive, Database, Package, Activity } from 'lucide-react';
import {
  getArticleRecommendation,
  getSiemensArticle,
} from '../lib/calculator/mlfbCatalog';
import { Modal } from './ui/Modal';

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  activeTab: ActiveTab;
  unifiedData: { config: UnifiedConfig; result: UnifiedResult };
  comfortData: { config: ComfortConfig; result: ComfortResult };
  proData: { config: ProfessionalConfig; result: ProfessionalResult };
}

const REPORT_META_KEY = 'wincc_report_meta';

function readSavedMeta(): { project?: string; engineer?: string } {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(REPORT_META_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export const ReportModal: React.FC<ReportModalProps> = ({
  isOpen,
  onClose,
  lang,
  activeTab,
  unifiedData,
  comfortData,
  proData,
}) => {
  const t = translations[lang];
  const [savedMeta] = useState(readSavedMeta);
  const [customProjectName, setCustomProjectName] = useState<string | null>(savedMeta.project ?? null);
  const [customEngineerName, setCustomEngineerName] = useState<string | null>(savedMeta.engineer ?? null);
  const [viewMode, setViewMode] = useState<'active' | 'all'>('active');

  const projectName =
    customProjectName !== null
      ? customProjectName
      : lang === 'ru'
        ? 'Проект автоматизации Siemens'
        : 'Siemens Automation Project';

  const engineerName =
    customEngineerName !== null
      ? customEngineerName
      : lang === 'ru'
        ? 'Инженер АСУ ТП'
        : 'Automation Engineer';

  const persistMeta = (project: string | null, engineer: string | null) => {
    try {
      window.localStorage.setItem(
        REPORT_META_KEY,
        JSON.stringify({ project: project ?? undefined, engineer: engineer ?? undefined })
      );
    } catch {
      // Ignore storage errors
    }
  };

  const dateStr = new Date().toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  // When opened from Master Tags in "active" mode, display all 3 platforms so report is never blank
  const effectiveAll = viewMode === 'all' || activeTab === 'master_tags';
  const showUnified = effectiveAll || activeTab === 'unified';
  const showComfort = effectiveAll || activeTab === 'comfort';
  const showProfessional = effectiveAll || activeTab === 'professional';

  const formatYears = (val: number) => {
    const rounded = Math.round(val);
    if (lang === 'en') return `~${val.toFixed(1)} yrs`;
    const suffix = formatPlural(rounded, 'ru', ['год', 'года', 'лет'], ['yr', 'yrs']).replace(
      `${rounded} `,
      ''
    );
    return `~${val.toFixed(1)} ${suffix}`;
  };

  const unifiedArticle = getSiemensArticle(unifiedData.config.storageMedium);
  const comfortArticle = getSiemensArticle(
    comfortData.config.storageMedium ||
      (comfortData.config.deviceType === 'rt_advanced' ? 'ssd_custom' : 'sd_2g')
  );
  const proArticle = getSiemensArticle('ssd_custom');

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      titleId="report-modal-title"
      title={t.reportTitle}
      subtitle={t.reportSubtitle}
      closeLabel={t.btnCancel}
      maxWidthClass="max-w-5xl"
      icon={
        <div className="w-9 h-9 rounded-lg bg-[#E6F4F5] dark:bg-[#00646E]/30 text-[#00646E] dark:text-[#22C4D6] flex items-center justify-center">
          <FileText className="w-5 h-5" aria-hidden="true" />
        </div>
      }
      headerActions={
        <div className="flex items-center gap-2 no-print">
          <div className="hidden sm:inline-flex items-center rounded-lg p-0.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setViewMode('active')}
              className={`px-2.5 py-1 rounded-md cursor-pointer ${
                viewMode === 'active'
                  ? 'bg-[#00646E] text-white'
                  : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              {t.reportViewActive}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('all')}
              className={`px-2.5 py-1 rounded-md cursor-pointer ${
                viewMode === 'all'
                  ? 'bg-[#00646E] text-white'
                  : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              {t.reportViewAll}
            </button>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#00646E] hover:bg-[#004F57] text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">{t.btnPrint}</span>
          </button>
        </div>
      }
    >
      <div className="bg-white dark:bg-[#0B1120] p-4 sm:p-6 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 space-y-6 print:border-none print:p-0">
        {/* Document Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between pb-5 border-b-2 border-[#00646E] gap-4">
          <div>
            <div className="text-xl font-bold tracking-tight text-[#00646E] dark:text-[#22C4D6]">
              WinCC Log &amp; Storage Architect
            </div>
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-0.5">
              {t.reportSubtitle}
            </div>
          </div>

          <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1.5">
            <div className="flex items-center justify-between md:justify-end gap-2">
              <span>{t.reportDate}</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">{dateStr}</span>
            </div>
            <div className="flex items-center justify-between md:justify-end gap-2">
              <label htmlFor="report-project-input">{t.reportProjectName}</label>
              <input
                id="report-project-input"
                type="text"
                value={projectName}
                onChange={(e) => {
                  setCustomProjectName(e.target.value);
                  persistMeta(e.target.value, customEngineerName);
                }}
                className="min-h-[32px] px-2 py-1 text-xs font-semibold rounded border border-slate-300 dark:border-slate-700 bg-transparent text-slate-900 dark:text-slate-100 md:text-right w-48"
              />
            </div>
            <div className="flex items-center justify-between md:justify-end gap-2">
              <label htmlFor="report-engineer-input">{t.reportEngineer}</label>
              <input
                id="report-engineer-input"
                type="text"
                value={engineerName}
                onChange={(e) => {
                  setCustomEngineerName(e.target.value);
                  persistMeta(customProjectName, e.target.value);
                }}
                className="min-h-[32px] px-2 py-1 text-xs font-semibold rounded border border-slate-300 dark:border-slate-700 bg-transparent text-slate-900 dark:text-slate-100 md:text-right w-48"
              />
            </div>
          </div>
        </div>

        {/* Section 1: WinCC Unified */}
        {showUnified && (
          <section className="space-y-3">
            <h3 className="font-semibold text-sm text-[#00646E] dark:text-[#22C4D6] flex items-center gap-2 pb-1.5 border-b border-slate-200 dark:border-slate-800">
              <Cpu className="w-4 h-4" aria-hidden="true" />
              <span>1. WinCC Unified ({unifiedData.result.storageBackend === 'mssql' ? 'MS SQL Server' : 'SQLite'})</span>
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left min-w-[520px]">
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  <tr>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-400">{t.reportTargetPlatform}</td>
                    <td className="py-2 pr-4 font-semibold font-mono">{unifiedData.result.deviceModel}</td>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-400">{t.reportRetention}</td>
                    <td className="py-2 font-semibold font-mono num-tabular">
                      {formatPlural(unifiedData.config.retentionDays, lang, ['день', 'дня', 'дней'], ['day', 'days'])} ({unifiedData.config.segmentHours} {lang === 'ru' ? 'ч/сегм.' : 'h/seg'})
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-400">{t.reportTotalTagsRate}</td>
                    <td className="py-2 pr-4 font-semibold font-mono num-tabular">
                      {formatPlural(unifiedData.result.totalTags, lang, ['тег', 'тега', 'тегов'], ['tag', 'tags'])} ({unifiedData.result.totalEntriesPerSec.toFixed(1)} {lang === 'ru' ? 'зап/с' : 'rec/s'})
                    </td>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-400">{t.reportEntriesPerDay}</td>
                    <td className="py-2 font-semibold font-mono num-tabular">
                      {unifiedData.result.entriesPerDay.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US')}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-400">{t.reportSqliteSegment}</td>
                    <td className="py-2 pr-4 font-bold font-mono num-tabular text-[#00646E] dark:text-[#22C4D6]">
                      {unifiedData.result.sqliteSegmentMb} MB
                    </td>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-400">{t.reportTotalArchive}</td>
                    <td className="py-2 font-bold font-mono num-tabular">
                      {unifiedData.result.totalStorageUsedGb >= 1
                        ? `${unifiedData.result.totalStorageUsedGb.toFixed(2)} GB`
                        : `${unifiedData.result.totalStorageUsedMb} MB`}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-400">{t.reportStorageUsage}</td>
                    <td className="py-2 pr-4 font-semibold font-mono num-tabular">
                      {unifiedData.config.storageSizeGb} GB ({unifiedData.result.storageOccupancyPct.toFixed(1)}%)
                    </td>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-400">{t.reportFlashEndurance}</td>
                    <td className="py-2 font-semibold font-mono num-tabular">
                      {!unifiedData.result.flashLifeApplicable
                        ? unifiedData.result.flashLifeReason === 'overflow'
                          ? t.flashLifeOverflow
                          : unifiedData.result.flashLifeReason === 'zero_writes'
                            ? t.flashLifeZeroWrites
                            : 'N/A (PC RT)'
                        : formatYears(unifiedData.result.estimatedFlashLifeYears)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {unifiedData.result.logItems.length > 0 && (
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                <table className="w-full text-xs text-left min-w-[600px]">
                  <thead className="bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                    <tr>
                      <th scope="col" className="p-2 font-semibold">{lang === 'ru' ? 'Имя в TIA' : 'TIA Name'}</th>
                      <th scope="col" className="p-2 font-semibold">{lang === 'ru' ? 'Тип' : 'Type'}</th>
                      <th scope="col" className="p-2 font-semibold">{lang === 'ru' ? 'Зап./сут' : 'Rec/day'}</th>
                      <th scope="col" className="p-2 font-semibold">{lang === 'ru' ? 'Глубина' : 'Retention'}</th>
                      <th scope="col" className="p-2 font-semibold">Max Segment</th>
                      <th scope="col" className="p-2 font-semibold text-right">{lang === 'ru' ? 'Объем' : 'Total'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono num-tabular">
                    {unifiedData.result.logItems.map((item) => (
                      <tr key={item.id}>
                        <td className="p-2 font-semibold">{item.name}</td>
                        <td className="p-2 font-sans">{lang === 'ru' ? item.categoryNameRu : item.categoryNameEn}</td>
                        <td className="p-2">{item.entriesPerDay.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US')}</td>
                        <td className="p-2">{item.retentionDays} d / {item.segmentHours} h</td>
                        <td className="p-2 font-semibold text-[#00646E] dark:text-[#22C4D6]">{item.sqliteSegmentMb} MB</td>
                        <td className="p-2 text-right font-semibold">
                          {item.totalLogGb >= 1 ? `${item.totalLogGb.toFixed(2)} GB` : `${item.totalLogMb} MB`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Section 2: WinCC Comfort */}
        {showComfort && (
          <section className="space-y-3">
            <h3 className="font-semibold text-sm text-emerald-700 dark:text-emerald-400 flex items-center gap-2 pb-1.5 border-b border-slate-200 dark:border-slate-800">
              <HardDrive className="w-4 h-4" aria-hidden="true" />
              <span>2. WinCC Comfort / RT Advanced (RDB / CSV)</span>
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left min-w-[520px]">
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  <tr>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-400">{t.reportDeviceFormat}</td>
                    <td className="py-2 pr-4 font-semibold font-mono">
                      {comfortData.result.deviceModel} / {comfortData.config.format.toUpperCase()}
                    </td>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-400">{t.reportRecordsPerLog}</td>
                    <td className="py-2 font-semibold font-mono num-tabular">
                      {comfortData.config.recordsPerLog.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US')}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-400">{t.reportFilesCount}</td>
                    <td className="py-2 pr-4 font-semibold font-mono num-tabular text-emerald-700 dark:text-emerald-400">
                      {comfortData.result.totalSegmentsAcrossAllLogs} / {comfortData.result.maxAllowedTotalSegments}
                    </td>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-400">{t.reportTotalArchive}</td>
                    <td className="py-2 font-semibold font-mono num-tabular">
                      {comfortData.result.totalStorageUsedGb >= 1
                        ? `${comfortData.result.totalStorageUsedGb.toFixed(2)} GB`
                        : `${comfortData.result.totalStorageUsedMb.toFixed(1)} MB`}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Section 3: WinCC Professional */}
        {showProfessional && (
          <section className="space-y-3">
            <h3 className="font-semibold text-sm text-sky-700 dark:text-sky-400 flex items-center gap-2 pb-1.5 border-b border-slate-200 dark:border-slate-800">
              <Database className="w-4 h-4" aria-hidden="true" />
              <span>3. WinCC Professional / V7-V8 (Microsoft SQL Server)</span>
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left min-w-[520px]">
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  <tr>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-400">{t.reportSqlEdition}</td>
                    <td className="py-2 pr-4 font-semibold">
                      {proData.config.sqlEdition === 'express'
                        ? 'SQL Server Express (10 GB/seg)'
                        : 'SQL Server Standard / Enterprise'}
                    </td>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-400">{lang === 'ru' ? 'Подключено сегментов' : 'Attached segments'}</td>
                    <td className="py-2 font-semibold font-mono num-tabular">
                      {proData.result.totalAttachedSegments} / 200
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-400">{t.reportTotalMdf}</td>
                    <td className="py-2 pr-4 font-bold font-mono num-tabular text-sky-700 dark:text-sky-400">
                      {proData.result.totalMdfSizeGb.toFixed(2)} GB (max seg: {proData.result.maxSegmentMdfGb.toFixed(2)} GB)
                    </td>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-400">{t.reportTotalDisk}</td>
                    <td className="py-2 font-bold font-mono num-tabular">
                      {proData.result.totalStorageGb.toFixed(2)} GB ({proData.result.requiredIops} IOPS)
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Section 4: Hardware BoM */}
        <section className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
          <h3 className="font-semibold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <Package className="w-4 h-4 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
            <span>{t.mlfbCardTitle}</span>
          </h3>
          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full text-xs text-left min-w-[580px]">
              <thead className="bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th scope="col" className="p-2.5 font-semibold">{lang === 'ru' ? 'Платформа' : 'Platform'}</th>
                  <th scope="col" className="p-2.5 font-semibold">{lang === 'ru' ? 'Носитель' : 'Medium'}</th>
                  <th scope="col" className="p-2.5 font-semibold font-mono">{t.mlfbSiemensArticle}</th>
                  <th scope="col" className="p-2.5 font-semibold">{lang === 'ru' ? 'Объем' : 'Capacity'}</th>
                  <th scope="col" className="p-2.5 font-semibold">{lang === 'ru' ? 'Применение' : 'Use case'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {showUnified && (
                  <tr>
                    <td className="p-2.5 font-semibold text-[#00646E] dark:text-[#22C4D6]">WinCC Unified</td>
                    <td className="p-2.5">{unifiedArticle.name}</td>
                    <td className="p-2.5 font-mono font-semibold">{unifiedArticle.mlfb}</td>
                    <td className="p-2.5 font-mono num-tabular">{unifiedData.config.storageSizeGb} GB</td>
                    <td className="p-2.5 text-slate-600 dark:text-slate-400">
                      {getArticleRecommendation(unifiedArticle, lang)}
                    </td>
                  </tr>
                )}
                {showComfort && (
                  <tr>
                    <td className="p-2.5 font-semibold text-emerald-700 dark:text-emerald-400">WinCC Comfort</td>
                    <td className="p-2.5">{comfortArticle.name}</td>
                    <td className="p-2.5 font-mono font-semibold">{comfortArticle.mlfb}</td>
                    <td className="p-2.5 font-mono num-tabular">
                      {comfortData.config.storageSizeGb || Math.round((comfortData.config.storageMediumMb || 2048) / 1024)} GB
                    </td>
                    <td className="p-2.5 text-slate-600 dark:text-slate-400">
                      {getArticleRecommendation(comfortArticle, lang)}
                    </td>
                  </tr>
                )}
                {showProfessional && (
                  <tr>
                    <td className="p-2.5 font-semibold text-sky-700 dark:text-sky-400">WinCC Professional</td>
                    <td className="p-2.5">{proArticle.name}</td>
                    <td className="p-2.5 font-mono font-semibold">{proArticle.mlfb}</td>
                    <td className="p-2.5 font-mono num-tabular">{proData.config.diskCapacityGb || 500} GB</td>
                    <td className="p-2.5 text-slate-600 dark:text-slate-400">
                      {getArticleRecommendation(proArticle, lang)}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 5: Network */}
        <section className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
          <h3 className="font-semibold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
            <span>{t.networkReportTitle}</span>
          </h3>
          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full text-xs text-left min-w-[540px]">
              <thead className="bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th scope="col" className="p-2.5 font-semibold">{lang === 'ru' ? 'Платформа' : 'Platform'}</th>
                  <th scope="col" className="p-2.5 font-semibold">{t.networkBandwidth}</th>
                  <th scope="col" className="p-2.5 font-semibold">{t.networkSaturation}</th>
                  <th scope="col" className="p-2.5 font-semibold">{t.networkDailyVolume}</th>
                  <th scope="col" className="p-2.5 font-semibold">{t.networkPacketsPerSec}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono num-tabular">
                {showUnified && (
                  <tr>
                    <td className="p-2.5 font-sans font-semibold text-[#00646E] dark:text-[#22C4D6]">WinCC Unified</td>
                    <td className="p-2.5 font-semibold">
                      {unifiedData.result.network.bandwidthKbps >= 1000
                        ? `${unifiedData.result.network.bandwidthMbps} Mbps`
                        : `${unifiedData.result.network.bandwidthKbps} Kbps`}
                    </td>
                    <td className="p-2.5">{unifiedData.result.network.fastEthernetSaturationPct}%</td>
                    <td className="p-2.5">{unifiedData.result.network.dailyTrafficMb} MB/day</td>
                    <td className="p-2.5">{unifiedData.result.network.telegramsPerSec} pkt/s</td>
                  </tr>
                )}
                {showComfort && (
                  <tr>
                    <td className="p-2.5 font-sans font-semibold text-emerald-700 dark:text-emerald-400">WinCC Comfort</td>
                    <td className="p-2.5 font-semibold">
                      {comfortData.result.network.bandwidthKbps >= 1000
                        ? `${comfortData.result.network.bandwidthMbps} Mbps`
                        : `${comfortData.result.network.bandwidthKbps} Kbps`}
                    </td>
                    <td className="p-2.5">{comfortData.result.network.fastEthernetSaturationPct}%</td>
                    <td className="p-2.5">{comfortData.result.network.dailyTrafficMb} MB/day</td>
                    <td className="p-2.5">{comfortData.result.network.telegramsPerSec} pkt/s</td>
                  </tr>
                )}
                {showProfessional && (
                  <tr>
                    <td className="p-2.5 font-sans font-semibold text-sky-700 dark:text-sky-400">WinCC Professional</td>
                    <td className="p-2.5 font-semibold">
                      {proData.result.network.bandwidthKbps >= 1000
                        ? `${proData.result.network.bandwidthMbps} Mbps`
                        : `${proData.result.network.bandwidthKbps} Kbps`}
                    </td>
                    <td className="p-2.5">{proData.result.network.fastEthernetSaturationPct}%</td>
                    <td className="p-2.5">{proData.result.network.dailyTrafficMb} MB/day</td>
                    <td className="p-2.5">{proData.result.network.telegramsPerSec} pkt/s</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Footer attribution (verified SIOS references only) */}
        <footer className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            <span>
              {lang === 'ru'
                ? 'Расчет по справочным данным Siemens SIOS 109782859, 109828368, 109746939 и ISA-18.2.'
                : 'Sizing reference based on Siemens SIOS 109782859, 109828368, 109746939 and ISA-18.2.'}
            </span>
          </div>
          <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
            wincc-log-architect.vercel.app (v3.0.0)
          </span>
        </footer>
      </div>
    </Modal>
  );
};
