'use client';

import React from 'react';
import { Language } from '../lib/types';
import { translations } from '../lib/i18n';
import { HelpCircle, BookOpen, ExternalLink, Calculator } from 'lucide-react';

export interface RouteFaqItem {
  question: string;
  answer: string;
}

interface SeoFaqSectionProps {
  lang: Language;
  sectionHeading: string;
  sectionIntro: string;
  faqItems: RouteFaqItem[];
}

export const SeoFaqSection: React.FC<SeoFaqSectionProps> = React.memo(
  ({ lang, sectionHeading, sectionIntro, faqItems }) => {
    const t = translations[lang];

    const formulas = [
      {
        platform: 'WinCC Unified',
        title: t.formulaSqliteTitle,
        math: t.formulaSqliteMath,
        desc: t.formulaSqliteDesc,
      },
      {
        platform: 'Flash Endurance',
        title: t.formulaFlashTitle,
        math: t.formulaFlashMath,
        desc: t.formulaFlashDesc,
      },
      {
        platform: 'Comfort / RT Advanced',
        title: t.formulaComfortTitle,
        math: t.formulaComfortMath,
        desc: t.formulaComfortDesc,
      },
      {
        platform: 'WinCC Professional / V7-V8',
        title: t.formulaProTitle,
        math: t.formulaProMath,
        desc: t.formulaProDesc,
      },
      {
        platform: 'ISA-18.2 / IEC 62682',
        title: t.formulaAlarmTitle,
        math: t.formulaAlarmMath,
        desc: t.formulaAlarmDesc,
      },
    ];

    const siosRefs = [
      {
        href: 'https://support.industry.siemens.com/cs/document/109782859/',
        title:
          lang === 'ru'
            ? 'SIOS 109782859: SIMATIC WinCC Unified System, архивирование (Logging)'
            : 'SIOS 109782859: SIMATIC WinCC Unified System - Logging',
        source: 'Siemens Industry Online Support',
      },
      {
        href: 'https://support.industry.siemens.com/cs/document/109828368/',
        title:
          lang === 'ru'
            ? 'SIOS 109828368: SIMATIC WinCC Unified V19 System Manual (лимиты панелей и PC RT)'
            : 'SIOS 109828368: SIMATIC WinCC Unified V19 System Manual (Panel & PC RT limits)',
        source: 'Siemens Industry Online Support',
      },
      {
        href: 'https://support.industry.siemens.com/cs/document/109746939/',
        title:
          lang === 'ru'
            ? 'SIOS 109746939: Архивирование переменных и тревог в WinCC (TIA Portal)'
            : 'SIOS 109746939: Logging Process Values and Alarms with WinCC (TIA Portal)',
        source: 'Siemens Industry Online Support',
      },
      {
        href: 'https://www.isa.org/standards-and-publications/isa-standards/isa-standards-committees/isa18',
        title:
          lang === 'ru'
            ? 'ANSI/ISA-18.2 / IEC 62682: управление сигнализацией промышленных процессов'
            : 'ANSI/ISA-18.2 / IEC 62682: Management of Alarm Systems for the Process Industries',
        source: 'International Society of Automation (ISA)',
      },
    ];

    return (
      <section className="mt-12 pt-8 border-t border-slate-200 dark:border-slate-800 space-y-10 no-print">
        <div className="max-w-3xl">
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            {sectionHeading}
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            {sectionIntro}
          </p>
        </div>

        {/* Route-specific FAQ (JSON-LD FAQPage is rendered at page level to prevent duplicate schema) */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t.faqTitle}
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {faqItems.map((item, idx) => (
              <article
                key={idx}
                className="workbench-panel p-4 space-y-2"
              >
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {item.question}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.answer}
                </p>
              </article>
            ))}
          </div>
        </div>

        {/* Calculation Methodology */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Calculator className="w-5 h-5 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t.methodologyHeading}
            </h3>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-4xl leading-relaxed">
            {t.methodologyIntro}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {formulas.map((f, idx) => (
              <div key={idx} className="workbench-panel p-4 flex flex-col justify-between gap-2.5">
                <div className="space-y-2">
                  <div className="text-[11px] font-mono font-semibold text-[#00646E] dark:text-[#22C4D6]">
                    {f.platform}
                  </div>
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {f.title}
                  </h4>
                  <div className="p-2.5 rounded-md bg-slate-100 dark:bg-[#0D1524] font-mono text-[11px] text-slate-900 dark:text-slate-100 break-words">
                    {f.math}
                  </div>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {f.desc}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Verified Siemens SIOS & Standard References */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t.siosRefTitle}
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {siosRefs.map((ref, idx) => (
              <a
                key={idx}
                href={ref.href}
                target="_blank"
                rel="noopener noreferrer"
                className="workbench-panel p-3.5 hover:border-[#00646E] dark:hover:border-[#22C4D6] transition-colors flex items-start gap-2.5"
              >
                <ExternalLink
                  className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {ref.title}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                    {ref.source}
                  </div>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>
    );
  }
);

SeoFaqSection.displayName = 'SeoFaqSection';
