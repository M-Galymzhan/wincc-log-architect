'use client';

import React from 'react';
import { NetworkMetrics, Language } from '../lib/types';
import { translations } from '../lib/i18n';
import { Activity, ShieldCheck, AlertTriangle, AlertOctagon, Info } from 'lucide-react';

interface NetworkBandwidthCardProps {
  network: NetworkMetrics;
  lang: Language;
}

export const NetworkBandwidthCard: React.FC<NetworkBandwidthCardProps> = React.memo(
  ({ network, lang }) => {
    const t = translations[lang];

    let statusBadgeColor =
      'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800';
    let statusLabel = t.networkStatusSafe;
    let StatusIcon = ShieldCheck;
    let barColor = '#047857';

    if (network.networkStatus === 'critical') {
      statusBadgeColor =
        'bg-red-100 text-red-900 dark:bg-red-950/60 dark:text-red-300 border-red-300 dark:border-red-800';
      statusLabel = t.networkStatusCritical;
      StatusIcon = AlertOctagon;
      barColor = '#B91C1C';
    } else if (network.networkStatus === 'warning') {
      statusBadgeColor =
        'bg-amber-100 text-amber-950 dark:bg-amber-950/60 dark:text-amber-300 border-amber-300 dark:border-amber-800';
      statusLabel = t.networkStatusWarning;
      StatusIcon = AlertTriangle;
      barColor = '#B45309';
    }

    const formattedBandwidth =
      network.bandwidthKbps >= 1000
        ? `${network.bandwidthMbps} ${lang === 'ru' ? 'Мбит/с' : 'Mbps'}`
        : `${network.bandwidthKbps} ${lang === 'ru' ? 'Кбит/с' : 'Kbps'}`;

    const visualBarWidth = Math.min(
      100,
      Math.max(network.bandwidthKbps > 0 ? 3 : 0, network.fastEthernetSaturationPct * 5)
    );

    const recommendation = lang === 'ru' ? network.recommendationRu : network.recommendationEn;

    return (
      <section className="workbench-panel p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 min-w-0">
            <Activity className="w-4 h-4 text-[#00646E] dark:text-[#22C4D6] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h3 className="font-semibold text-xs text-slate-900 dark:text-slate-100 truncate">
                {t.networkCardTitle}
              </h3>
              <span className="text-[11px] text-slate-600 dark:text-slate-400">
                S7comm / OMS+ / OPC UA
              </span>
            </div>
          </div>

          <span
            className={`text-[11px] font-semibold px-2 py-0.5 rounded border inline-flex items-center gap-1 ${statusBadgeColor}`}
          >
            <StatusIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {statusLabel}
          </span>
        </div>

        <div className="flex flex-col gap-2 p-3 rounded-lg bg-slate-50 dark:bg-[#0D1524] border border-slate-200 dark:border-slate-800">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <span className="text-[11px] text-slate-600 dark:text-slate-400">{t.networkBandwidth}</span>
              <div className="text-lg font-bold font-mono num-tabular text-slate-900 dark:text-white">
                {formattedBandwidth}
              </div>
            </div>
            <div className="text-right">
              <span className="text-[11px] text-slate-600 dark:text-slate-400">{t.networkSaturation}</span>
              <div className="text-xs font-bold font-mono num-tabular text-slate-800 dark:text-slate-200">
                {network.fastEthernetSaturationPct}% / 100 {lang === 'ru' ? 'Мбит/с' : 'Mbps'}
              </div>
            </div>
          </div>

          <div
            role="meter"
            aria-label={t.networkSaturation}
            aria-valuenow={network.fastEthernetSaturationPct}
            aria-valuemin={0}
            aria-valuemax={100}
            className="w-full bg-slate-200 dark:bg-slate-800 h-2 rounded-full overflow-hidden"
          >
            <div
              className="h-full rounded-full transition-[width] duration-300"
              style={{ width: `${visualBarWidth}%`, backgroundColor: barColor }}
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 text-xs">
          <div className="p-2 rounded-lg bg-slate-50 dark:bg-[#0D1524] border border-slate-200 dark:border-slate-800">
            <span className="text-slate-600 dark:text-slate-400 block text-[11px] truncate">
              {t.networkDailyVolume}
            </span>
            <span className="font-mono num-tabular font-semibold text-slate-900 dark:text-slate-100">
              {network.dailyTrafficMb} {lang === 'ru' ? 'МБ' : 'MB'}
            </span>
          </div>

          <div className="p-2 rounded-lg bg-slate-50 dark:bg-[#0D1524] border border-slate-200 dark:border-slate-800">
            <span className="text-slate-600 dark:text-slate-400 block text-[11px] truncate">
              {t.networkMonthlyVolume}
            </span>
            <span className="font-mono num-tabular font-semibold text-slate-900 dark:text-slate-100">
              {network.monthlyTrafficGb} {lang === 'ru' ? 'ГБ' : 'GB'}
            </span>
          </div>

          <div className="p-2 rounded-lg bg-slate-50 dark:bg-[#0D1524] border border-slate-200 dark:border-slate-800">
            <span className="text-slate-600 dark:text-slate-400 block text-[11px] truncate">
              {t.networkPacketsPerSec}
            </span>
            <span className="font-mono num-tabular font-semibold text-slate-900 dark:text-slate-100">
              {network.telegramsPerSec} {lang === 'ru' ? 'пак/с' : 'pkt/s'}
            </span>
          </div>
        </div>

        <div className="flex items-start gap-2 p-2.5 rounded-lg bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/70 text-xs text-sky-950 dark:text-sky-200">
          <Info className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0 mt-0.5" aria-hidden="true" />
          <span className="leading-relaxed">{recommendation}</span>
        </div>
      </section>
    );
  }
);

NetworkBandwidthCard.displayName = 'NetworkBandwidthCard';
