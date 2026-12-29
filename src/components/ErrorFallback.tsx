'use client';

import React from 'react';
import { STORAGE_KEY } from '../lib/storageKeys';

const TEXT = {
  ru: {
    title: 'Страница не смогла открыться',
    body: 'Ваш проект сохранён в браузере. Попробуйте ещё раз. Если не поможет, скачайте сохранённые данные и сбросьте проект.',
    retry: 'Попробовать ещё раз',
    download: 'Скачать данные проекта',
    reset: 'Сбросить проект',
    confirm: 'Удалить сохранённый проект из этого браузера? Отменить это нельзя.',
  },
  en: {
    title: 'The page could not be opened',
    body: 'Your project is still stored in the browser. Try again. If that does not help, download the stored data and reset the project.',
    retry: 'Try again',
    download: 'Download project data',
    reset: 'Reset project',
    confirm: 'Delete the stored project from this browser? This cannot be undone.',
  },
} as const;

function downloadStoredProject() {
  const data = window.localStorage.getItem(STORAGE_KEY);
  if (!data) return;
  const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'wincc-log-architect-recovery.json';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

/** Inline styles on purpose: the global error page is rendered without the stylesheet of the app. */
export const ErrorFallback: React.FC<{ retry: () => void }> = ({ retry }) => {
  const lang =
    typeof window !== 'undefined' && window.location.pathname.startsWith('/en') ? 'en' : 'ru';
  const t = TEXT[lang];
  const button: React.CSSProperties = {
    minHeight: 40,
    padding: '8px 16px',
    borderRadius: 8,
    border: '1px solid #00646E',
    background: 'transparent',
    color: 'inherit',
    font: 'inherit',
    fontWeight: 600,
    cursor: 'pointer',
  };

  return (
    <main style={{ maxWidth: 560, margin: '12vh auto', padding: '0 20px', fontFamily: 'system-ui, sans-serif' }}>
      <h1 style={{ fontSize: 24, fontWeight: 700, margin: '0 0 12px' }}>{t.title}</h1>
      <p style={{ fontSize: 15, lineHeight: 1.6, margin: '0 0 20px' }}>{t.body}</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <button type="button" onClick={retry} style={{ ...button, background: '#00646E', color: '#fff' }}>
          {t.retry}
        </button>
        <button type="button" onClick={downloadStoredProject} style={button}>
          {t.download}
        </button>
        <button
          type="button"
          onClick={() => {
            if (!window.confirm(t.confirm)) return;
            window.localStorage.removeItem(STORAGE_KEY);
            window.location.reload();
          }}
          style={{ ...button, borderColor: '#B91C1C' }}
        >
          {t.reset}
        </button>
      </div>
    </main>
  );
};
