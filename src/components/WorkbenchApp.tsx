'use client';

import React, { useMemo, useState, useCallback, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import { worstCaseLogs } from '../lib/calculator/worstCase';
import { useRouter } from 'next/navigation';
import { ActiveTab, Language, MasterLoggingTag, ProjectState } from '../lib/types';
import { useProjectStore } from '../hooks/useProjectStore';
import { useSharedCalculation } from '../hooks/useSharedCalculation';
import { chooseTheme, getServerThemeSnapshot, getThemeSnapshot, subscribeTheme } from '../lib/theme';
import { APP_VERSION } from '../lib/version';
import { LimitSourcesPanel } from './workbench/LimitSourcesPanel';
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
import { Header, TAB_TO_SEGMENT } from './Header';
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
const ShareModal = dynamic(() => import('./ShareModal').then((m) => m.ShareModal));
const IndustryPresetsModal = dynamic(() =>
  import('./IndustryPresetsModal').then((m) => m.IndustryPresetsModal)
);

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
    updateProject,
    exportProjectJson,
    importProjectJson,
    toasts,
    revision,
    undoRevision,
    addToast,
    removeToast,
  } = useProjectStore();

  const theme = useSyncExternalStore(subscribeTheme, getThemeSnapshot, getServerThemeSnapshot);

  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isCheatSheetOpen, setIsCheatSheetOpen] = useState(false);
  const [isPresetsOpen, setIsPresetsOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const shared = useSharedCalculation(lang, updateProject, addToast);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);

  const handleToggleTheme = useCallback(() => {
    chooseTheme(getThemeSnapshot() === 'dark' ? 'light' : 'dark');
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
      const withAudit = <T extends { includeAudit?: boolean; auditEntriesPerDay?: number }>(config: T): T =>
        preset.enableAudit
          ? {
              ...config,
              includeAudit: true,
              auditEntriesPerDay: Math.max(config.auditEntriesPerDay || 0, 200),
            }
          : config;

      updateProject(
        (project) => {
          switch (activeTab) {
            case 'unified':
              return {
                ...project,
                unifiedTags: getPresetUnifiedTags(preset, lang),
                unifiedConfig: withAudit(project.unifiedConfig),
              };
            case 'comfort':
              return {
                ...project,
                comfortTags: getPresetComfortTags(preset, lang),
                comfortConfig: withAudit(project.comfortConfig),
              };
            case 'professional':
              return {
                ...project,
                proTags: getPresetProTags(preset, lang),
                proConfig: withAudit(project.proConfig),
              };
            default:
              return { ...project, masterTags: getPresetMasterTags(preset, lang) };
          }
        },
        lang === 'ru' ? `Применён шаблон: ${preset.nameRu}` : `Preset applied: ${preset.nameEn}`
      );
    },
    [activeTab, lang, updateProject]
  );

  const handlePushToUnified = useCallback(
    (tags: MasterLoggingTag[], targetDataLogId?: string) => {
      updateProject(
        (project) => ({
          ...project,
          unifiedTags: tags.map((tag) =>
            adaptMasterTagToUnified(tag, {
              targetDataLogId,
              dataLogs: project.unifiedConfig.dataLogs,
              lang,
            })
          ),
        }),
        lang === 'ru'
          ? `Перенесено в WinCC Unified: ${tags.length}`
          : `Pushed ${tags.length} tags to WinCC Unified`
      );
      router.push(`/${lang}/unified`);
    },
    [lang, updateProject, router]
  );

  const handlePushToComfort = useCallback(
    (tags: MasterLoggingTag[], targetDataLogId?: string) => {
      updateProject(
        (project) => ({
          ...project,
          comfortTags: tags.map(
            (tag) =>
              adaptMasterTagToComfort(tag, {
                targetDataLogId,
                dataLogs: project.comfortConfig.dataLogs,
                lang,
              }).tag
          ),
        }),
        lang === 'ru'
          ? `Перенесено в WinCC Comfort: ${tags.length}`
          : `Pushed ${tags.length} tags to WinCC Comfort`
      );
      router.push(`/${lang}/comfort`);
    },
    [lang, updateProject, router]
  );

  const handlePushToProfessional = useCallback(
    (tags: MasterLoggingTag[]) => {
      updateProject(
        (project) => ({
          ...project,
          proTags: tags.map((tag) => adaptMasterTagToProfessional(tag, { lang }).tag),
        }),
        lang === 'ru'
          ? `Перенесено в WinCC Professional: ${tags.length}`
          : `Pushed ${tags.length} tags to WinCC Professional`
      );
      router.push(`/${lang}/professional`);
    },
    [lang, updateProject, router]
  );

  const handlePullFromRuntime = useCallback(
    (runtime: 'unified' | 'comfort' | 'professional') => {
      const pull = (project: ProjectState): MasterLoggingTag[] =>
        runtime === 'unified'
          ? project.unifiedTags.map((tag, index) =>
              adaptUnifiedToMasterTag(tag, index, { dataLogs: project.unifiedConfig.dataLogs })
            )
          : runtime === 'comfort'
            ? project.comfortTags.map((tag, index) =>
                adaptComfortToMasterTag(tag, index, { dataLogs: project.comfortConfig.dataLogs })
              )
            : project.proTags.map((tag, index) => adaptProfessionalToMasterTag(tag, index));
      const count = { unified: state.unifiedTags, comfort: state.comfortTags, professional: state.proTags }[
        runtime
      ].length;
      updateProject(
        (project) => ({ ...project, masterTags: pull(project) }),
        lang === 'ru' ? `Загружено тегов: ${count}` : `Pulled ${count} tags into Master Table`
      );
    },
    [state.unifiedTags, state.comfortTags, state.proTags, updateProject, lang]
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
        onOpenShare={() => setIsShareOpen(true)}
        onExportJson={() => exportProjectJson(lang)}
        onImportJson={() => importProjectJson(lang)}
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
            onApply={updateProject}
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
            onApply={updateProject}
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
            onApply={updateProject}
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
            onApply={updateProject}
          />
        )}

        <LimitSourcesPanel lang={lang} activeTab={activeTab} page={TAB_TO_SEGMENT[activeTab]} />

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
            Siemens WinCC Log &amp; Storage Architect v{APP_VERSION} |{' '}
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
          unifiedData={{
            config: state.unifiedConfig,
            result: unifiedResult,
            worst: worstCaseLogs(state.unifiedTags, state.unifiedConfig),
          }}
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

      {isShareOpen && (
        <ShareModal
          onClose={() => setIsShareOpen(false)}
          state={state}
          activeTab={activeTab}
          path={`/${lang}/${TAB_TO_SEGMENT[activeTab]}`}
          lang={lang}
          onExportJson={() => exportProjectJson(lang)}
        />
      )}

      <ConfirmModal
        isOpen={shared.pending !== null}
        onClose={shared.clearPending}
        title={lang === 'ru' ? 'Открыть расчёт из ссылки?' : 'Open the calculation from the link?'}
        message={
          lang === 'ru'
            ? 'Он заменит ваш текущий расчёт на этой вкладке. Остальные вкладки не изменятся. Замену можно отменить через Ctrl+Z, пока страница открыта.'
            : 'It replaces your current calculation on this tab. The other tabs do not change. You can undo this with Ctrl+Z while the page is open.'
        }
        confirmLabel={lang === 'ru' ? 'Открыть' : 'Open'}
        cancelLabel={lang === 'ru' ? 'Оставить мой' : 'Keep mine'}
        onConfirm={() => {
          if (shared.pending) shared.apply(shared.pending);
        }}
      />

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
          updateProject(
            () => createDefaultProjectState(lang),
            lang === 'ru' ? 'Проект сброшен к стартовым настройкам' : 'Project reset to defaults',
            'info'
          );
        }}
      />

      <Toast
        toasts={toasts}
        revision={revision}
        lang={lang}
        onUndo={undoRevision}
        onDismiss={removeToast}
      />
    </div>
  );
};
