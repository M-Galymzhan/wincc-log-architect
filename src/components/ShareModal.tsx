'use client';

import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, Share2 } from 'lucide-react';
import type { ActiveTab, Language, ProjectState } from '../lib/types';
import { LONG_LINK_CHARS, MAX_LINK_CHARS, encodeShareHash } from '../lib/shareLink';
import { useCopyFeedback } from '../hooks/useCopyFeedback';
import { Modal } from './ui/Modal';

interface ShareModalProps {
  onClose: () => void;
  state: ProjectState;
  activeTab: ActiveTab;
  /** Address of the page of this tab, for example "/ru/unified". */
  path: string;
  lang: Language;
  onExportJson: () => void;
}

const TAB_NAMES: Record<ActiveTab, { ru: string; en: string }> = {
  unified: { ru: 'WinCC Unified', en: 'WinCC Unified' },
  comfort: { ru: 'WinCC Comfort', en: 'WinCC Comfort' },
  professional: { ru: 'WinCC Professional', en: 'WinCC Professional' },
  master_tags: { ru: 'Мастер-теги', en: 'Master Tags' },
};

export const ShareModal: React.FC<ShareModalProps> = ({
  onClose,
  state,
  activeTab,
  path,
  lang,
  onExportJson,
}) => {
  const isRu = lang === 'ru';
  const { copiedId, copyText } = useCopyFeedback();
  const [link, setLink] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    encodeShareHash(state, activeTab).then(
      (hash) => {
        if (!current) return;
        if (hash.length > MAX_LINK_CHARS) setFailed(true);
        else setLink(`${window.location.origin}${path}${hash}`);
      },
      () => {
        if (current) setFailed(true);
      }
    );
    return () => {
      current = false;
    };
  }, [state, activeTab, path]);

  const isLong = link.length > LONG_LINK_CHARS;
  const length = link.length.toLocaleString(isRu ? 'ru-RU' : 'en-US');
  const copied = copiedId === 'share';

  return (
    <Modal
      isOpen
      onClose={onClose}
      titleId="share-title"
      title={isRu ? 'Поделиться расчётом' : 'Share the calculation'}
      subtitle={`${isRu ? 'Вкладка' : 'Tab'}: ${TAB_NAMES[activeTab][lang]}`}
      icon={<Share2 className="w-5 h-5 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />}
      closeLabel={isRu ? 'Закрыть' : 'Close'}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4 text-sm text-slate-700 dark:text-slate-300">
        {!failed && (
          <>
            <p>
              {isRu
                ? 'По этой ссылке коллега увидит те же настройки, журналы и теги. Изменения в расчёте после копирования в ссылку не попадут.'
                : 'A colleague who opens this link sees the same settings, logs and tags. Changes made after copying are not added to the link.'}
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                readOnly
                value={link}
                onFocus={(e) => e.currentTarget.select()}
                aria-label={isRu ? 'Ссылка на расчёт' : 'Link to the calculation'}
                className="min-h-[40px] flex-1 min-w-0 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] font-mono text-xs text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                disabled={!link}
                onClick={() => copyText(link, 'share')}
                className="min-h-[40px] px-4 rounded-lg bg-[#00646E] hover:bg-[#004F57] text-white font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {copied ? <Check className="w-4 h-4" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
                <span aria-live="polite">
                  {copied ? (isRu ? 'Скопировано' : 'Copied') : isRu ? 'Скопировать' : 'Copy'}
                </span>
              </button>
            </div>
          </>
        )}

        {(failed || isLong) && (
          <div
            role="note"
            className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 p-3 space-y-2.5"
          >
            <p>
              {failed
                ? isRu
                  ? 'Расчёт не помещается в ссылку или браузер её не поддерживает. Отправьте файл проекта.'
                  : 'The calculation does not fit into a link, or the browser does not support it. Send the project file instead.'
                : isRu
                  ? `Ссылка длинная (${length} знаков), мессенджер может её обрезать. Надёжнее отправить файл проекта.`
                  : `The link is long (${length} characters) and a messenger may cut it. Sending the project file is safer.`}
            </p>
            <button
              type="button"
              onClick={onExportJson}
              className="min-h-[36px] px-3 rounded-lg border border-amber-400 dark:border-amber-700 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer hover:bg-amber-100 dark:hover:bg-amber-900/40"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              {isRu ? 'Скачать проект (JSON)' : 'Download the project (JSON)'}
            </button>
          </div>
        )}

        {!failed && (
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {isRu
              ? 'Расчёт записан в самой ссылке и на сервер не отправляется. Имена тегов и адреса ПЛК увидит каждый, кто получит ссылку.'
              : 'The calculation is stored in the link itself and is not sent to a server. Anyone who gets the link can see the tag names and PLC addresses.'}
          </p>
        )}
      </div>
    </Modal>
  );
};
