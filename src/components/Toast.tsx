'use client';

import React, { useEffect } from 'react';
import { Language, ToastMessage } from '../lib/types';
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X, Undo2 } from 'lucide-react';

interface ToastProps {
  toasts: ToastMessage[];
  /** Current revision of the project: a toast can undo its change only while nothing newer exists. */
  revision: number;
  lang: Language;
  onUndo: (revision: number) => void;
  onDismiss: (id: string) => void;
}

const ToastItem: React.FC<Omit<ToastProps, 'toasts'> & { toast: ToastMessage }> = ({
  toast,
  revision,
  lang,
  onUndo,
  onDismiss,
}) => {
  const canUndo = toast.revision !== undefined && toast.revision === revision;
  useEffect(() => {
    // Errors stay longer: they explain what the user has to do
    const duration = toast.type === 'error' ? 10_000 : toast.revision !== undefined ? 6_500 : 4_000;
    const timer = window.setTimeout(() => {
      onDismiss(toast.id);
    }, duration);
    return () => window.clearTimeout(timer);
  }, [toast.id, toast.type, toast.revision, onDismiss]);

  const tone =
    toast.type === 'error'
      ? {
          box: 'border-red-300 dark:border-red-800 bg-red-50 dark:bg-[#231014] text-red-950 dark:text-red-100',
          icon: <AlertCircle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0" aria-hidden="true" />,
        }
      : toast.type === 'warning'
        ? {
            box: 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-[#241A0B] text-amber-950 dark:text-amber-100',
            icon: <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" aria-hidden="true" />,
          }
        : toast.type === 'info'
          ? {
              box: 'border-[#00646E]/40 dark:border-[#22C4D6]/40 bg-[#E6F4F5] dark:bg-[#0D1E26] text-slate-900 dark:text-slate-100',
              icon: <Info className="w-4 h-4 text-[#00646E] dark:text-[#22C4D6] shrink-0" aria-hidden="true" />,
            }
          : {
              box: 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-[#0C2119] text-emerald-950 dark:text-emerald-100',
              icon: <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />,
            };

  return (
    <div
      role={toast.type === 'error' ? 'alert' : 'status'}
      className={`pointer-events-auto flex items-center justify-between gap-2.5 px-3.5 py-3 rounded-lg border shadow-lg transition-opacity ${tone.box}`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {tone.icon}
        <p className="text-xs font-medium leading-snug break-words">{toast.message}</p>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        {canUndo && (
          <button
            type="button"
            onClick={() => {
              onUndo(revision);
              onDismiss(toast.id);
            }}
            className="min-h-[32px] px-2.5 py-1 rounded-md bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <Undo2 className="w-3 h-3" aria-hidden="true" />
            <span>{lang === 'ru' ? 'Отменить' : 'Undo'}</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => onDismiss(toast.id)}
          className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-md text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
          aria-label={lang === 'ru' ? 'Закрыть уведомление' : 'Close notification'}
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

/**
 * Live region container stays permanently mounted so screen readers announce dynamic notifications.
 */
export const Toast: React.FC<ToastProps> = ({ toasts, ...rest }) => {
  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="fixed bottom-20 xl:bottom-6 inset-x-4 sm:left-auto sm:right-6 sm:w-96 z-40 flex flex-col gap-2 pointer-events-none no-print"
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} {...rest} />
      ))}
    </div>
  );
};
