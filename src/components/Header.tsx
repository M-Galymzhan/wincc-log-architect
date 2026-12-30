'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { ActiveTab, Language, Theme } from '../lib/types';
import { APP_VERSION, SUPPORT_URL, feedbackUrl } from '../lib/version';
import { translations } from '../lib/i18n';
import {
  Sun,
  Moon,
  FileText,
  Download,
  Upload,
  ClipboardList,
  Cpu,
  Layers,
  Undo2,
  Coffee,
  Redo2,
  MoreHorizontal,
  RotateCcw,
  FolderOpen,
  ChevronDown,
  MessageSquareWarning,
  Share2,
} from 'lucide-react';

interface HeaderProps {
  lang: Language;
  activeTab: ActiveTab;
  theme: Theme;
  onToggleTheme: () => void;
  onOpenReport: () => void;
  onOpenCheatSheet: () => void;
  onOpenPresets: () => void;
  onOpenShare: () => void;
  onExportJson: () => void;
  onImportJson: () => void;
  onResetProject: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
}

/** Closes an open menu on a click outside of it and on Escape. */
function useDismiss(
  isOpen: boolean,
  ref: React.RefObject<HTMLDivElement | null>,
  setOpen: (open: boolean) => void
) {
  useEffect(() => {
    if (!isOpen) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      ref.current?.querySelector('button')?.focus();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen, ref, setOpen]);
}

export const TAB_TO_SEGMENT: Record<ActiveTab, string> = {
  unified: 'unified',
  comfort: 'comfort',
  professional: 'professional',
  master_tags: 'master-tags',
};

export const Header: React.FC<HeaderProps> = React.memo(
  ({
    lang,
    activeTab,
    theme,
    onToggleTheme,
    onOpenReport,
    onOpenCheatSheet,
    onOpenPresets,
    onOpenShare,
    onExportJson,
    onImportJson,
    onResetProject,
    canUndo,
    canRedo,
    onUndo,
    onRedo,
  }) => {
    const t = translations[lang];
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [projectMenuOpen, setProjectMenuOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);
    const projectMenuRef = useRef<HTMLDivElement>(null);
    useDismiss(mobileMenuOpen, menuRef, setMobileMenuOpen);
    useDismiss(projectMenuOpen, projectMenuRef, setProjectMenuOpen);

    const segment = TAB_TO_SEGMENT[activeTab];
    const ruHref = `/ru/${segment}`;
    const enHref = `/en/${segment}`;

    return (
      <>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#00646E] focus:text-white focus:text-xs focus:font-semibold"
        >
          {lang === 'ru' ? 'Перейти к основному содержимому' : 'Skip to main content'}
        </a>

        <header className="workbench-header sticky top-0 z-30 no-print">
          <div className="w-full max-w-[1560px] mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2">
            {/* Brand */}
            <div className="flex items-center gap-2 min-w-0">
              <Link
                href={`/${lang}`}
                className="flex items-center gap-2.5 min-w-0 group"
              >
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[#00646E] flex items-center justify-center text-white shrink-0">
                  <Cpu className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                </div>
                <span className="font-bold text-sm sm:text-base tracking-tight text-slate-900 dark:text-white truncate">
                  WinCC Log Architect
                </span>
              </Link>
              <span className="hidden min-[1440px]:inline-block text-xs font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shrink-0">
                TIA V14-V21+ / WinCC V7-V8
              </span>
              <a
                href="https://github.com/M-Galymzhan/wincc-log-architect/commits/main"
                target="_blank"
                rel="noopener noreferrer"
                title={
                  lang === 'ru'
                    ? `Версия v${APP_VERSION} на GitHub`
                    : `Release v${APP_VERSION} on GitHub`
                }
                className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-mono font-semibold bg-[#E6F4F5] dark:bg-[#00646E]/30 text-[#00646E] dark:text-[#22C4D6] border border-[#00646E]/25 dark:border-[#22C4D6]/30 shrink-0"
              >
                v{APP_VERSION}
              </a>
              <a
                href={SUPPORT_URL}
                target="_blank"
                rel="noopener noreferrer"
                title={t.supportHint}
                aria-label={t.supportHint}
                className="hidden xl:inline-flex min-h-[28px] px-2 items-center gap-1 rounded text-xs font-semibold text-[#B4302A] dark:text-[#FF8A87] bg-[#C7372F]/10 hover:bg-[#C7372F]/20 border border-[#C7372F]/30 transition-colors shrink-0"
              >
                <Coffee className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lang === 'ru' ? 'Кофе' : 'Coffee'}</span>
              </a>
            </div>

            {/* Desktop Controls */}
            <div className="hidden lg:flex items-center gap-1.5 shrink-0">
              <div className="flex items-center gap-1 mr-1">
                <button
                  type="button"
                  onClick={onUndo}
                  disabled={!canUndo}
                  title={lang === 'ru' ? 'Отменить (Ctrl+Z)' : 'Undo (Ctrl+Z)'}
                  aria-label={lang === 'ru' ? 'Отменить' : 'Undo'}
                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Undo2 className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onRedo}
                  disabled={!canRedo}
                  title={lang === 'ru' ? 'Повторить (Ctrl+Y)' : 'Redo (Ctrl+Y)'}
                  aria-label={lang === 'ru' ? 'Повторить' : 'Redo'}
                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Redo2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                onClick={onOpenPresets}
                className="min-h-[36px] px-2 xl:px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
                <span>{lang === 'ru' ? 'Шаблоны' : 'Presets'}</span>
              </button>

              <button
                type="button"
                onClick={onOpenCheatSheet}
                className="min-h-[36px] px-2 xl:px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                <ClipboardList className="w-3.5 h-3.5 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
                <span>{lang === 'ru' ? 'Шпаргалка' : 'Cheat Sheet'}</span>
              </button>

              <button
                type="button"
                onClick={onOpenShare}
                title={t.shareBtn}
                aria-label={t.shareBtn}
                className="min-h-[36px] min-w-[36px] justify-center min-[1440px]:px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
                <span className="hidden min-[1440px]:inline">{t.shareBtn}</span>
              </button>

              <button
                type="button"
                onClick={onOpenReport}
                className="min-h-[36px] px-2 xl:px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 bg-[#00646E] hover:bg-[#004F57] text-white cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lang === 'ru' ? 'Отчет' : 'Report'}</span>
              </button>

              <div className="h-5 w-px bg-slate-300 dark:bg-slate-700 mx-0.5" aria-hidden="true" />

              <div className="relative" ref={projectMenuRef}>
                <button
                  type="button"
                  onClick={() => setProjectMenuOpen((prev) => !prev)}
                  aria-haspopup="menu"
                  aria-expanded={projectMenuOpen}
                  className="min-h-[36px] px-2 xl:px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
                  <span>{lang === 'ru' ? 'Проект' : 'Project'}</span>
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                {projectMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-1.5 w-64 rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 shadow-xl p-1.5 z-50 space-y-1 text-sm"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProjectMenuOpen(false);
                        onExportJson();
                      }}
                      className="w-full min-h-[40px] px-3 py-2 rounded-md text-left font-medium inline-flex items-center gap-2 cursor-pointer text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{t.btnExportJson}</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProjectMenuOpen(false);
                        onImportJson();
                      }}
                      className="w-full min-h-[40px] px-3 py-2 rounded-md text-left font-medium inline-flex items-center gap-2 cursor-pointer text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{t.btnImportJson}</span>
                    </button>
                    <div className="border-t border-slate-200 dark:border-slate-800 my-1" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProjectMenuOpen(false);
                        onResetProject();
                      }}
                      className="w-full min-h-[40px] px-3 py-2 rounded-md text-left font-medium inline-flex items-center gap-2 cursor-pointer text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{lang === 'ru' ? 'Сбросить проект' : 'Reset project'}</span>
                    </button>
                  </div>
                )}
              </div>

              <div
                role="group"
                aria-label={lang === 'ru' ? 'Язык интерфейса' : 'Interface language'}
                className="inline-flex items-center rounded-lg p-0.5 bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-semibold"
              >
                <Link
                  href={ruHref}
                  hrefLang="ru"
                  aria-current={lang === 'ru' ? 'true' : undefined}
                  className={`px-2 py-1 rounded-md transition-colors ${
                    lang === 'ru'
                      ? 'bg-[#00646E] text-white'
                      : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  RU
                </Link>
                <Link
                  href={enHref}
                  hrefLang="en"
                  aria-current={lang === 'en' ? 'true' : undefined}
                  className={`px-2 py-1 rounded-md transition-colors ${
                    lang === 'en'
                      ? 'bg-[#00646E] text-white'
                      : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  EN
                </Link>
              </div>

              <button
                type="button"
                onClick={onToggleTheme}
                title={theme === 'dark' ? (lang === 'ru' ? 'Светлая тема' : 'Light mode') : (lang === 'ru' ? 'Темная тема' : 'Dark mode')}
                aria-label={theme === 'dark' ? (lang === 'ru' ? 'Светлая тема' : 'Light mode') : (lang === 'ru' ? 'Темная тема' : 'Dark mode')}
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-amber-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Moon className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>

            {/* Compact Mobile & Tablet Controls (< 1024px) */}
            <div className="flex lg:hidden items-center gap-1.5 shrink-0" ref={menuRef}>
              <div
                role="group"
                aria-label={lang === 'ru' ? 'Язык' : 'Language'}
                className="inline-flex items-center rounded-lg p-0.5 bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-semibold"
              >
                <Link
                  href={ruHref}
                  hrefLang="ru"
                  aria-current={lang === 'ru' ? 'true' : undefined}
                  className={`min-h-[34px] px-2 inline-flex items-center rounded-md ${
                    lang === 'ru'
                      ? 'bg-[#00646E] text-white'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  RU
                </Link>
                <Link
                  href={enHref}
                  hrefLang="en"
                  aria-current={lang === 'en' ? 'true' : undefined}
                  className={`min-h-[34px] px-2 inline-flex items-center rounded-md ${
                    lang === 'en'
                      ? 'bg-[#00646E] text-white'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  EN
                </Link>
              </div>

              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? (lang === 'ru' ? 'Светлая тема' : 'Light mode') : (lang === 'ru' ? 'Темная тема' : 'Dark mode')}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-amber-400 cursor-pointer"
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Moon className="w-4 h-4" aria-hidden="true" />
                )}
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen((prev) => !prev)}
                  aria-haspopup="menu"
                  aria-expanded={mobileMenuOpen}
                  aria-label={lang === 'ru' ? 'Меню действий' : 'Actions menu'}
                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
                </button>

                {mobileMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-1.5 w-60 max-w-[calc(100vw-1.5rem)] rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 shadow-xl p-1.5 z-50 space-y-1 text-xs"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onOpenReport();
                      }}
                      className="w-full min-h-[42px] px-3 py-2 rounded-md text-left font-semibold bg-[#00646E] text-white inline-flex items-center gap-2 cursor-pointer"
                    >
                      <FileText className="w-4 h-4" aria-hidden="true" />
                      <span>{t.btnReport}</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onOpenShare();
                      }}
                      className="w-full min-h-[42px] px-3 py-2 rounded-md text-left font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Share2 className="w-4 h-4 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
                      <span>{t.shareBtn}</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onOpenPresets();
                      }}
                      className="w-full min-h-[42px] px-3 py-2 rounded-md text-left font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Layers className="w-4 h-4 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
                      <span>{t.btnIndustryPresets}</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onOpenCheatSheet();
                      }}
                      className="w-full min-h-[42px] px-3 py-2 rounded-md text-left font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-2 cursor-pointer"
                    >
                      <ClipboardList className="w-4 h-4 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
                      <span>{t.btnTiaCheatSheet}</span>
                    </button>
                    <div className="border-t border-slate-200 dark:border-slate-800 my-1" />
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        role="menuitem"
                        disabled={!canUndo}
                        onClick={() => {
                          setMobileMenuOpen(false);
                          onUndo();
                        }}
                        className="min-h-[40px] px-2.5 py-1.5 rounded-md text-left font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Undo2 className="w-4 h-4" aria-hidden="true" />
                        <span>{lang === 'ru' ? 'Отмена' : 'Undo'}</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={!canRedo}
                        onClick={() => {
                          setMobileMenuOpen(false);
                          onRedo();
                        }}
                        className="min-h-[40px] px-2.5 py-1.5 rounded-md text-left font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Redo2 className="w-4 h-4" aria-hidden="true" />
                        <span>{lang === 'ru' ? 'Повтор' : 'Redo'}</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          onExportJson();
                        }}
                        className="min-h-[40px] px-2.5 py-1.5 rounded-md text-left font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-4 h-4" aria-hidden="true" />
                        <span>JSON &darr;</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          onImportJson();
                        }}
                        className="min-h-[40px] px-2.5 py-1.5 rounded-md text-left font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Upload className="w-4 h-4" aria-hidden="true" />
                        <span>JSON &uarr;</span>
                      </button>
                    </div>
                    <div className="border-t border-slate-200 dark:border-slate-800 my-1" />
                    <a
                      href={SUPPORT_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      role="menuitem"
                      onClick={() => setMobileMenuOpen(false)}
                      className="w-full min-h-[40px] px-2.5 py-1.5 rounded-md font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-2"
                    >
                      <Coffee className="w-4 h-4 text-[#B4302A] dark:text-[#FF8A87]" aria-hidden="true" />
                      <span>{t.supportBtn}</span>
                    </a>
                    <a
                      href={feedbackUrl(lang, segment)}
                      target="_blank"
                      rel="noopener noreferrer"
                      role="menuitem"
                      onClick={() => setMobileMenuOpen(false)}
                      className="w-full min-h-[40px] px-2.5 py-1.5 rounded-md font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-2"
                    >
                      <MessageSquareWarning className="w-4 h-4 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
                      <span>{t.feedbackBtn}</span>
                    </a>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onResetProject();
                      }}
                      className="w-full min-h-[40px] px-2.5 py-1.5 rounded-md text-left font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 inline-flex items-center gap-2 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                      <span>{lang === 'ru' ? 'Сбросить проект' : 'Reset project'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>
      </>
    );
  }
);

Header.displayName = 'Header';
