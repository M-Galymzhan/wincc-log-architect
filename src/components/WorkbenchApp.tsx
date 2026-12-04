'use client';

import React, { useMemo, useState, useEffect, useCallback, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { ActiveTab, Language, MasterLoggingTag, Theme } from '../lib/types';
import { useProjectStore } from '../hooks/useProjectStore';
import { calculateUnified } from '../lib/calculator/unifiedEngine';
import { calculateComfort } from '../lib/calculator/comfortEngine';
import { calculateProfessional } from '../lib/calculator/professionalEngine';
import {
  adaptMasterTagToUnified,
  adaptMasterTagToComfort,
  adaptMasterTagToProfessional,
  adaptUnifiedToMasterTag,
  adaptComfortToMasterTag,
  adaptProfessionalToMasterTag,
} from '../lib/calculator/smoothingEngine';
import {
  IndustryPreset,
  getPresetUnifiedTags,
  getPresetComfortTags,
  getPresetProTags,
  getPresetMasterTags,
} from '../lib/presets';
import { Header } from './Header';
import { NavigationTabs } from './NavigationTabs';
import { SeoFaqSection, RouteFaqItem } from './SeoFaqSection';
import { Toast } from './Toast';
import { ConfirmModal } from './ConfirmModal';
import { createDefaultProjectState } from '../lib/projectDefaults';

const TabSkeleton = () => (
  <div className="workbench-panel p-6 animate-pulse motion-reduce:animate-none space-y-4">
    <div className="h-5 w-48 rounded bg-slate-200 dark:bg-slate-800" />
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="h-10 rounded bg-slate-200 dark:bg-slate-800" />
      <div className="h-10 rounded bg-slate-200 dark:bg-slate-800" />
      <div className="h-10 rounded bg-slate-200 dark:bg-slate-800" />
    </div>
    <div className="h-44 rounded bg-slate-100 dark:bg-slate-900" />
  </div>
);

const UnifiedTab = dynamic(() => import('./tabs/UnifiedTab').then((m) => m.UnifiedTab), {
  loading: TabSkeleton,
});
const ComfortTab = dynamic(() => import('./tabs/ComfortTab').then((m) => m.ComfortTab), {
  loading: TabSkeleton,
});
const ProfessionalTab = dynamic(
  () => import('./tabs/ProfessionalTab').then((m) => m.ProfessionalTab),
  { loading: TabSkeleton }
);
const MasterTagsTab = dynamic(
  () => import('./tabs/MasterTagsTab').then((m) => m.MasterTagsTab),
  { loading: TabSkeleton }
);
const ReportModal = dynamic(() => import('./ReportModal').then((m) => m.ReportModal));
const TiaCheatSheetModal = dynamic(() =>
  import('./TiaCheatSheetModal').then((m) => m.TiaCheatSheetModal)
);
const IndustryPresetsModal = dynamic(() =>
  import('./IndustryPresetsModal').then((m) => m.IndustryPresetsModal)
);

const THEME_EVENT = 'wincc-theme-change';

function subscribeTheme(cb: () => void) {
  window.addEventListener(THEME_EVENT, cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener(THEME_EVENT, cb);
    window.removeEventListener('storage', cb);
  };
}

function getThemeSnapshot(): Theme {
  if (typeof document === 'undefined') return 'dark';
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

function getServerThemeSnapshot(): Theme {
  return 'dark';
}

interface WorkbenchAppProps {
  lang: Language;
  activeTab: ActiveTab;
  pageH1: string;
  pageSubheading: string;
  guideHeading: string;
  guideIntro: string;
  faqItems: RouteFaqItem[];
}

export const WorkbenchApp: React.FC<WorkbenchAppProps> = ({
  lang,
  activeTab,
  pageH1,
  pageSubheading,
  guideHeading,
  guideIntro,
  faqItems,
}) => {
  const router = useRouter();
  const {
    state,
    canUndo,
    canRedo,
    undo,
    redo,
    setUnifiedTags,
    setUnifiedConfig,
    setComfortTags,
    setComfortConfig,
    setProTags,
    setProConfig,
    setMasterTags,
    replaceProject,
    exportProjectJson,
    importProjectJson,
    toasts,
    addToast,
    removeToast,
  } = useProjectStore();

  const theme = useSyncExternalStore(subscribeTheme, getThemeSnapshot, getServerThemeSnapshot);

  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isCheatSheetOpen, setIsCheatSheetOpen] = useState(false);
  const [isPresetsOpen, setIsPresetsOpen] = useState(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);

  // Sync document language attribute cleanly on route changes
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  // Register offline-capable PWA Service Worker
  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Ignore registration errors in restricted browsing modes
      });
    }
  }, []);

  const handleToggleTheme = useCallback(() => {
    const next: Theme = document.documentElement.classList.contains('dark') ? 'light' : 'dark';
    document.documentElement.classList.toggle('dark', next === 'dark');
    try {
      window.localStorage.setItem('wincc_theme', next);
    } catch {
      // Ignore storage errors
    }
    window.dispatchEvent(new Event(THEME_EVENT));
  }, []);

  const unifiedResult = useMemo(
    () => calculateUnified(state.unifiedTags, state.unifiedConfig, lang),
    [state.unifiedTags, state.unifiedConfig, lang]
  );
  const comfortResult = useMemo(
    () => calculateComfort(state.comfortTags, state.comfortConfig, lang),
    [state.comfortTags, state.comfortConfig, lang]
  );
  const proResult = useMemo(
    () => calculateProfessional(state.proTags, state.proConfig, lang),
    [state.proTags, state.proConfig, lang]
  );

  const handleSelectPreset = useCallback(
    (preset: IndustryPreset) => {
      if (activeTab === 'unified') {
        setUnifiedTags(getPresetUnifiedTags(preset, lang));
        if (preset.enableAudit) {
          setUnifiedConfig((prev) => ({
            ...prev,
            includeAudit: true,
            auditEntriesPerDay: Math.max(prev.auditEntriesPerDay || 0, 200),
          }));
        }
      } else if (activeTab === 'comfort') {
        setComfortTags(getPresetComfortTags(preset, lang));
        if (preset.enableAudit) {
          setComfortConfig((prev) => ({
            ...prev,
            includeAudit: true,
            auditEntriesPerDay: Math.max(prev.auditEntriesPerDay || 0, 200),
          }));
        }
      } else if (activeTab === 'professional') {
        setProTags(getPresetProTags(preset, lang));
        if (preset.enableAudit) {
          setProConfig((prev) => ({
            ...prev,
            includeAudit: true,
            auditEntriesPerDay: Math.max(prev.auditEntriesPerDay || 0, 200),
          }));
        }
      } else {
        setMasterTags(getPresetMasterTags(preset, lang));
      }

      addToast(
        lang === 'ru'
          ? `Применен шаблон: ${preset.nameRu}`
          : `Preset applied: ${preset.nameEn}`,
        'success',
        undo
      );
    },
    [
      activeTab,
      lang,
      setUnifiedTags,
      setUnifiedConfig,
      setComfortTags,
      setComfortConfig,
      setProTags,
      setProConfig,
      setMasterTags,
      addToast,
      undo,
    ]
  );

  const handlePushToUnified = useCallback(
    (tags: MasterLoggingTag[], targetDataLogId?: string) => {
      const adapted = tags.map((tag) =>
        adaptMasterTagToUnified(tag, {
          targetDataLogId,
          dataLogs: state.unifiedConfig.dataLogs,
          lang,
        })
      );
      setUnifiedTags(adapted);
      addToast(
        lang === 'ru'
          ? `Перенесено в WinCC Unified: ${adapted.length}`
          : `Pushed ${adapted.length} tags to WinCC Unified`,
        'success',
        undo
      );
      router.push(`/${lang}/unified`);
    },
    [state.unifiedConfig.dataLogs, lang, setUnifiedTags, addToast, undo, router]
  );

  const handlePushToComfort = useCallback(
    (tags: MasterLoggingTag[], targetDataLogId?: string) => {
      const adapted = tags.map(
        (tag) =>
          adaptMasterTagToComfort(tag, {
            targetDataLogId,
            dataLogs: state.comfortConfig.dataLogs,
            lang,
          }).tag
      );
      setComfortTags(adapted);
      addToast(
        lang === 'ru'
          ? `Перенесено в WinCC Comfort: ${adapted.length}`
          : `Pushed ${adapted.length} tags to WinCC Comfort`,
        'success',
        undo
      );
      router.push(`/${lang}/comfort`);
    },
    [state.comfortConfig.dataLogs, lang, setComfortTags, addToast, undo, router]
  );

  const handlePushToProfessional = useCallback(
    (tags: MasterLoggingTag[]) => {
      const adapted = tags.map((tag) => adaptMasterTagToProfessional(tag, { lang }).tag);
      setProTags(adapted);
      addToast(
        lang === 'ru'
          ? `Перенесено в WinCC Professional: ${adapted.length}`
          : `Pushed ${adapted.length} tags to WinCC Professional`,
        'success',
        undo
      );
      router.push(`/${lang}/professional`);
    },
    [lang, setProTags, addToast, undo, router]
  );

  const handlePullFromRuntime = useCallback(
    (runtime: 'unified' | 'comfort' | 'professional') => {
      let pulled: MasterLoggingTag[] = [];
      if (runtime === 'unified') {
        pulled = state.unifiedTags.map((ut, idx) =>
          adaptUnifiedToMasterTag(ut, idx, { dataLogs: state.unifiedConfig.dataLogs })
        );
      } else if (runtime === 'comfort') {
        pulled = state.comfortTags.map((ct, idx) =>
          adaptComfortToMasterTag(ct, idx, { dataLogs: state.comfortConfig.dataLogs })
        );
      } else {
        pulled = state.proTags.map((pt, idx) => adaptProfessionalToMasterTag(pt, idx));
      }
      setMasterTags(pulled);
      addToast(
        lang === 'ru'
          ? `Загружено тегов: ${pulled.length}`
          : `Pulled ${pulled.length} tags into Master Table`,
        'success',
        undo
      );
    },
    [
      state.unifiedTags,
      state.unifiedConfig.dataLogs,
      state.comfortTags,
      state.comfortConfig.dataLogs,
      state.proTags,
      setMasterTags,
      addToast,
      lang,
      undo,
    ]
  );

  const warningsCount = useMemo(
    () => ({
      unified: unifiedResult.warnings.length,
      comfort: comfortResult.warnings.length,
      professional: proResult.warnings.length,
    }),
    [unifiedResult.warnings.length, comfortResult.warnings.length, proResult.warnings.length]
  );

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        lang={lang}
        activeTab={activeTab}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onOpenReport={() => setIsReportOpen(true)}
        onOpenCheatSheet={() => setIsCheatSheetOpen(true)}
        onOpenPresets={() => setIsPresetsOpen(true)}
        onExportJson={() => {
          exportProjectJson(lang);
          addToast(
            lang === 'ru' ? 'Проект сохранен в JSON' : 'Project exported to JSON',
            'success'
          );
        }}
        onImportJson={() => importProjectJson(lang, (msg, type) => addToast(msg, type))}
        onResetProject={() => setIsResetConfirmOpen(true)}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={undo}
        onRedo={redo}
      />

      <main
        id="main-content"
        className="flex-1 w-full max-w-[1560px] mx-auto px-3 sm:px-6 lg:px-8 pt-5 pb-12"
      >
        <div className="mb-4 space-y-1">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {pageH1}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-4xl">
            {pageSubheading}
          </p>
        </div>

        <NavigationTabs activeTab={activeTab} lang={lang} warningsCount={warningsCount} />

        {activeTab === 'unified' && (
          <UnifiedTab
            tags={state.unifiedTags}
            setTags={setUnifiedTags}
            config={state.unifiedConfig}
            setConfig={setUnifiedConfig}
            result={unifiedResult}
            lang={lang}
            onShowToast={addToast}
            onUndo={undo}
          />
        )}

        {activeTab === 'comfort' && (
          <ComfortTab
            tags={state.comfortTags}
            setTags={setComfortTags}
            config={state.comfortConfig}
            setConfig={setComfortConfig}
            result={comfortResult}
            lang={lang}
            onShowToast={addToast}
            onUndo={undo}
          />
        )}

        {activeTab === 'professional' && (
          <ProfessionalTab
            tags={state.proTags}
            setTags={setProTags}
            config={state.proConfig}
            setConfig={setProConfig}
            result={proResult}
            lang={lang}
            onShowToast={addToast}
            onUndo={undo}
          />
        )}

        {activeTab === 'master_tags' && (
          <MasterTagsTab
            masterTags={state.masterTags}
            setMasterTags={setMasterTags}
            onPushToUnified={handlePushToUnified}
            onPushToComfort={handlePushToComfort}
            onPushToProfessional={handlePushToProfessional}
            onPullFromRuntime={handlePullFromRuntime}
            unifiedDataLogs={state.unifiedConfig.dataLogs || []}
            comfortDataLogs={state.comfortConfig.dataLogs || []}
            lang={lang}
            onShowToast={addToast}
            onUndo={undo}
          />
        )}

        <SeoFaqSection
          lang={lang}
          sectionHeading={guideHeading}
          sectionIntro={guideIntro}
          faqItems={faqItems}
        />
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 py-5 px-4 text-xs text-slate-600 dark:text-slate-400 no-print">
        <div className="max-w-[1560px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            Siemens WinCC Log &amp; Storage Architect v3.1.0 |{' '}
            {lang === 'ru'
              ? 'Независимый инженерный инструмент (не аффилирован с Siemens AG)'
              : 'Independent engineering tool (not affiliated with Siemens AG)'}
          </span>
          <div className="flex items-center gap-4">
            <a
              href="https://github.com/M-Galymzhan/wincc-log-architect"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#00646E] dark:hover:text-[#22C4D6] underline"
            >
              GitHub
            </a>
            <a
              href="/llms.txt"
              className="hover:text-[#00646E] dark:hover:text-[#22C4D6] underline"
            >
              llms.txt
            </a>
          </div>
        </div>
      </footer>

      {isReportOpen && (
        <ReportModal
          isOpen={isReportOpen}
          onClose={() => setIsReportOpen(false)}
          lang={lang}
          activeTab={activeTab}
          unifiedData={{ config: state.unifiedConfig, result: unifiedResult }}
          comfortData={{ config: state.comfortConfig, result: comfortResult }}
          proData={{ config: state.proConfig, result: proResult }}
        />
      )}

      {isCheatSheetOpen && (
        <TiaCheatSheetModal
          isOpen={isCheatSheetOpen}
          onClose={() => setIsCheatSheetOpen(false)}
          activeTab={activeTab}
          lang={lang}
          unifiedData={{ config: state.unifiedConfig, result: unifiedResult }}
          comfortData={{ config: state.comfortConfig, result: comfortResult }}
          proData={{ config: state.proConfig, result: proResult }}
          onShowToast={addToast}
        />
      )}

      {isPresetsOpen && (
        <IndustryPresetsModal
          isOpen={isPresetsOpen}
          onClose={() => setIsPresetsOpen(false)}
          onSelectPreset={handleSelectPreset}
          activeTab={activeTab}
          lang={lang}
        />
      )}

      <ConfirmModal
        isOpen={isResetConfirmOpen}
        onClose={() => setIsResetConfirmOpen(false)}
        title={lang === 'ru' ? 'Сбросить весь проект?' : 'Reset entire project?'}
        message={
          lang === 'ru'
            ? 'Все вкладки (Unified, Comfort, Professional и Мастер-теги) вернутся к стартовым значениям. Действие можно отменить через Ctrl+Z.'
            : 'All tabs (Unified, Comfort, Professional, and Master Tags) will return to defaults. You can restore your state via Ctrl+Z.'
        }
        confirmLabel={lang === 'ru' ? 'Сбросить проект' : 'Reset project'}
        cancelLabel={lang === 'ru' ? 'Отмена' : 'Cancel'}
        onConfirm={() => {
          replaceProject(createDefaultProjectState(lang));
          addToast(
            lang === 'ru' ? 'Проект сброшен к стартовым настройкам' : 'Project reset to defaults',
            'info',
            undo
          );
        }}
      />

      <Toast toasts={toasts} onDismiss={removeToast} />
    </div>
  );
};
