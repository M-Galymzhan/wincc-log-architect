'use client';

import React, { useState, useRef, useCallback } from 'react';
import { ActiveTab, Language } from '../lib/types';
import { translations, formatPlural } from '../lib/i18n';
import { ParsedTagItem, ImportParseResult, parseTagsFromFile } from '../lib/tagImporter';
import {
  FileSpreadsheet,
  Upload,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { Modal } from './ui/Modal';

/** Toast text after an import: how many tags came in and which logs were added for them. */
export function importToast(count: number, createdLogs: string[], lang: Language): string {
  const text = lang === 'ru' ? `Импортировано тегов: ${count}` : `Imported ${count} tags`;
  if (createdLogs.length === 0) return text;
  const names = createdLogs.slice(0, 3).join(', ') + (createdLogs.length > 3 ? '…' : '');
  return `${text}. ${lang === 'ru' ? 'Добавлены журналы' : 'Logs added'}: ${names}`;
}

interface ImportTagsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (tags: ParsedTagItem[], mode: 'append' | 'replace') => void;
  /** The list holds only the example, so imported tags should take its place. */
  replaceByDefault?: boolean;
  tab?: ActiveTab;
  lang: Language;
}

export const ImportTagsModal: React.FC<ImportTagsModalProps> = ({
  isOpen,
  onClose,
  onImport,
  replaceByDefault = false,
  lang,
}) => {
  const t = translations[lang];
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [parseResult, setParseResult] = useState<ImportParseResult | null>(null);
  const [chosenMode, setImportMode] = useState<'append' | 'replace' | null>(null);
  const importMode = chosenMode ?? (replaceByDefault ? 'replace' : 'append');

  const handleClose = useCallback(() => {
    setSelectedFile(null);
    setParseResult(null);
    setIsProcessing(false);
    setIsDragging(false);
    setImportMode(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    onClose();
  }, [onClose]);

  const parseFile = async (file: File, preferredSheetName?: string) => {
    setIsProcessing(true);
    setSelectedFile(file);
    try {
      const result = await parseTagsFromFile(file, lang, preferredSheetName);
      setParseResult(result);
    } catch (err: unknown) {
      const errMsg =
        err instanceof Error
          ? err.message
          : typeof err === 'string'
            ? err
            : lang === 'ru'
              ? 'Ошибка чтения файла'
              : 'File read error';
      setParseResult({
        success: false,
        filename: file.name,
        totalDetected: 0,
        tags: [],
        errors: [errMsg],
        format: 'xlsx',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      parseFile(e.dataTransfer.files[0]);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      parseFile(e.target.files[0]);
    }
  };

  const handleConfirm = () => {
    if (parseResult && parseResult.tags.length > 0) {
      onImport(parseResult.tags, importMode);
      handleClose();
    }
  };

  const previewRows = parseResult ? parseResult.tags.slice(0, 8) : [];
  const remainingCount = parseResult ? Math.max(0, parseResult.tags.length - 8) : 0;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      titleId="import-tags-modal-title"
      title={t.importModalTitle}
      subtitle={t.importModalSubtitle}
      closeLabel={t.btnCancel}
      maxWidthClass="max-w-2xl"
      icon={
        <div className="w-9 h-9 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
          <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
        </div>
      }
      footer={
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleClose}
            className="min-h-[40px] px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            {t.btnCancel}
          </button>
          <button
            type="button"
            disabled={!parseResult || !parseResult.success || parseResult.tags.length === 0 || isProcessing}
            onClick={handleConfirm}
            className="min-h-[40px] px-4 py-2 text-xs font-semibold rounded-lg bg-[#00646E] hover:bg-[#004F57] text-white disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
            <span>{t.importBtnSubmit.replace('{n}', String(parseResult?.totalDetected || 0))}</span>
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <label
          htmlFor="tia-import-file-input"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`block border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
            isDragging
              ? 'border-[#00646E] dark:border-[#22C4D6] bg-[#E6F4F5]/60 dark:bg-[#00646E]/20'
              : 'border-slate-300 dark:border-slate-700 hover:border-[#00646E] dark:hover:border-[#22C4D6] bg-slate-50 dark:bg-[#0D1524]'
          }`}
        >
          <input
            id="tia-import-file-input"
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv,.txt"
            onChange={handleInputChange}
            className="sr-only"
          />

          {isProcessing ? (
            <div className="flex flex-col items-center gap-2 py-4">
              <RefreshCw
                className="w-7 h-7 text-[#00646E] dark:text-[#22C4D6] animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {lang === 'ru'
                  ? 'Разбор таблицы TIA Portal...'
                  : 'Parsing TIA Portal workbook...'}
              </span>
            </div>
          ) : parseResult ? (
            <div className="flex items-center justify-center gap-3 py-1">
              {parseResult.success ? (
                <CheckCircle2
                  className="w-6 h-6 text-emerald-700 dark:text-emerald-400 shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <AlertTriangle
                  className="w-6 h-6 text-red-700 dark:text-red-400 shrink-0"
                  aria-hidden="true"
                />
              )}
              <div className="text-left">
                <div className="text-xs font-semibold text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                  <span>{parseResult.filename}</span>
                  <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {parseResult.format}
                  </span>
                </div>
                <div
                  className={`text-xs font-medium mt-0.5 ${
                    parseResult.success
                      ? 'text-emerald-800 dark:text-emerald-300'
                      : 'text-red-800 dark:text-red-300'
                  }`}
                >
                  {t.importDetectedTags}{' '}
                  <strong className="font-mono num-tabular">
                    {formatPlural(parseResult.totalDetected, lang, ['тег', 'тега', 'тегов'], ['tag', 'tags'])}
                  </strong>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1.5">
              <div className="w-11 h-11 rounded-lg bg-[#E6F4F5] dark:bg-[#00646E]/30 text-[#00646E] dark:text-[#22C4D6] flex items-center justify-center mb-1">
                <Upload className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                {t.importDropTitle}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400">{t.importDropHint}</div>
            </div>
          )}
        </label>

        {/* Sheet selector when Excel workbook contains multiple sheets */}
        {selectedFile && parseResult?.sheetNames && parseResult.sheetNames.length > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-slate-50 dark:bg-[#0D1524] border border-slate-200 dark:border-slate-800">
            <label
              htmlFor="import-sheet-select"
              className="text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              {lang === 'ru' ? 'Лист Excel для импорта:' : 'Excel worksheet:'}
            </label>
            <select
              id="import-sheet-select"
              value={parseResult.sheetName || parseResult.sheetNames[0]}
              onChange={(e) => parseFile(selectedFile, e.target.value)}
              className="min-h-[36px] px-2.5 py-1 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            >
              {parseResult.sheetNames.map((sheet) => (
                <option key={sheet} value={sheet}>
                  {sheet}
                </option>
              ))}
            </select>
          </div>
        )}

        {parseResult && parseResult.errors.length > 0 && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-red-50 dark:bg-red-950/35 border border-red-300 dark:border-red-800 text-red-900 dark:text-red-200 text-xs flex items-start gap-2.5"
          >
            <AlertTriangle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <div className="font-semibold">{t.importToastError}</div>
              {parseResult.errors.map((err, i) => (
                <div key={i}>{err}</div>
              ))}
            </div>
          </div>
        )}

        {parseResult?.notices?.map((notice) => (
          <div
            key={notice}
            role="status"
            className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/35 border border-amber-300 dark:border-amber-800/70 text-amber-950 dark:text-amber-200 text-xs flex items-start gap-2.5"
          >
            <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        ))}

        {parseResult && parseResult.success && parseResult.tags.length > 0 && (
          <>
            <fieldset className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0D1524] border border-slate-200 dark:border-slate-800 space-y-2">
              <legend className="text-xs font-semibold text-slate-900 dark:text-white px-1">
                {t.importModeOptionTitle}
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <label
                  className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer ${
                    importMode === 'append'
                      ? 'bg-white dark:bg-slate-900 border-[#00646E] dark:border-[#22C4D6]'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="importMode"
                    checked={importMode === 'append'}
                    onChange={() => setImportMode('append')}
                    className="accent-[#00646E]"
                  />
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {t.importModeAppend}
                  </span>
                </label>

                <label
                  className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer ${
                    importMode === 'replace'
                      ? 'bg-white dark:bg-slate-900 border-red-600 dark:border-red-500'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="importMode"
                    checked={importMode === 'replace'}
                    onChange={() => setImportMode('replace')}
                    className="accent-red-600"
                  />
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {t.importModeReplace}
                  </span>
                </label>
              </div>
            </fieldset>

            <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-white mb-2 flex items-center justify-between">
                <span>{t.importPreviewTitle.replace('{n}', String(previewRows.length))}</span>
                {remainingCount > 0 && (
                  <span className="text-xs text-slate-600 dark:text-slate-400">
                    {lang === 'ru'
                      ? `+ ещё ${remainingCount}`
                      : `+ ${remainingCount} more`}
                  </span>
                )}
              </div>

              <div className="relative overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 dark:bg-[#0D1524] text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th scope="col" className="p-2.5 font-semibold">{t.importColName}</th>
                      <th scope="col" className="p-2.5 font-semibold">{t.importColType}</th>
                      <th scope="col" className="p-2.5 font-semibold">{t.importColMode}</th>
                      <th scope="col" className="p-2.5 font-semibold">{t.importColCycle}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {previewRows.map((tag, idx) => (
                      <tr key={idx}>
                        <td className="p-2.5 font-mono text-slate-900 dark:text-slate-100 truncate max-w-[200px]">
                          {tag.name}
                        </td>
                        <td className="p-2.5 font-mono text-slate-700 dark:text-slate-300">
                          {String(tag.tia?.DataType ?? tag.dataType)}
                        </td>
                        <td className="p-2.5">
                          <span className="px-1.5 py-0.5 rounded text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                            {tag.mode === 'cyclic'
                              ? 'Cyclic'
                              : tag.mode === 'ondemand'
                                ? 'On demand'
                                : 'On change'}
                          </span>
                        </td>
                        <td className="p-2.5 font-mono num-tabular text-slate-700 dark:text-slate-300">
                          {tag.cycleSec} s
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
};
