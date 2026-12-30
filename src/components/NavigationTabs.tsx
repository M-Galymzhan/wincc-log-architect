'use client';

import React, { useRef } from 'react';
import Link from 'next/link';
import { ActiveTab, Language } from '../lib/types';
import { formatPlural, translations } from '../lib/i18n';
import { Layers, HardDrive, Database, SlidersHorizontal, AlertTriangle } from 'lucide-react';

interface NavigationTabsProps {
  activeTab: ActiveTab;
  lang: Language;
  warningsCount?: {
    unified?: number;
    comfort?: number;
    professional?: number;
  };
}

export const NavigationTabs: React.FC<NavigationTabsProps> = React.memo(
  ({ activeTab, lang, warningsCount }) => {
    const t = translations[lang];
    const linkRefs = useRef<Array<HTMLAnchorElement | null>>([]);

    const tabs = [
      {
        id: 'unified' as ActiveTab,
        href: `/${lang}/unified`,
        label: t.tabUnified,
        badge: 'SQLite / MS SQL',
        icon: Layers,
        warnCount: warningsCount?.unified || 0,
      },
      {
        id: 'comfort' as ActiveTab,
        href: `/${lang}/comfort`,
        label: t.tabComfort,
        badge: t.tabComfortBadge,
        icon: HardDrive,
        warnCount: warningsCount?.comfort || 0,
      },
      {
        id: 'professional' as ActiveTab,
        href: `/${lang}/professional`,
        label: t.tabProfessional,
        badge: t.tabProfessionalBadge,
        icon: Database,
        warnCount: warningsCount?.professional || 0,
      },
      {
        id: 'master_tags' as ActiveTab,
        href: `/${lang}/master-tags`,
        label: t.tabMasterTags,
        badge: t.tabMasterTagsBadge,
        icon: SlidersHorizontal,
        warnCount: 0,
      },
    ];

    const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
      let nextIdx = -1;
      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = tabs.length - 1;

      if (nextIdx >= 0) {
        e.preventDefault();
        linkRefs.current[nextIdx]?.focus();
      }
    };

    return (
      <nav
        aria-label={lang === 'ru' ? 'Платформы Siemens WinCC' : 'Siemens WinCC platforms'}
        className="grid grid-cols-2 xl:grid-cols-4 gap-2 p-1.5 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 w-full max-w-[1560px] mx-auto mb-5 no-print"
      >
        {tabs.map((tab, idx) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <Link
              key={tab.id}
              ref={(el) => {
                linkRefs.current[idx] = el;
              }}
              href={tab.href}
              aria-current={isActive ? 'page' : undefined}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={`min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
                isActive
                  ? 'bg-[#00646E] text-white'
                  : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <Icon className="max-sm:hidden w-4 h-4 shrink-0" aria-hidden="true" />
                <span data-tab-name className="leading-tight sm:truncate">{tab.label}</span>
              </span>

              <span className="flex items-center gap-1.5 shrink-0">
                {tab.warnCount > 0 && (
                  <span
                    title={t.tabHasWarnings}
                    aria-label={formatPlural(tab.warnCount, lang, ['предупреждение', 'предупреждения', 'предупреждений'], ['warning', 'warnings'])}
                    className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-xs font-mono num-tabular font-semibold ${
                      isActive
                        ? 'bg-amber-400 text-amber-950'
                        : 'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300'
                    }`}
                  >
                    <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                    {tab.warnCount}
                  </span>
                )}
                <span
                  className={`hidden ${
                    // The name of the tab matters more than its database when a warning takes the room
                    tab.warnCount > 0 ? 'min-[1440px]:inline-block' : 'sm:inline-block'
                  } text-xs font-mono px-1.5 py-0.5 rounded ${
                    isActive
                      ? 'bg-white/15 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {tab.badge}
                </span>
              </span>
            </Link>
          );
        })}
      </nav>
    );
  }
);

NavigationTabs.displayName = 'NavigationTabs';
