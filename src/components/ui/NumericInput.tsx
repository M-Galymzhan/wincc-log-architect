'use client';

import React, { useState, useId } from 'react';

interface NumericInputProps {
  id?: string;
  label?: string;
  ariaLabel?: string;
  value: number;
  onChange: (nextValue: number) => void;
  min?: number;
  max?: number;
  softMaxWarning?: string;
  step?: number | 'any';
  integer?: boolean;
  unit?: string;
  helperText?: string;
  disabled?: boolean;
  className?: string;
  compact?: boolean;
}

/**
 * Buffered numeric input that never fights the user's cursor during typing.
 * Allows clearing the field completely, validates inline, and commits sanitized
 * bounds on blur while live-updating valid intermediate numbers.
 */
export const NumericInput: React.FC<NumericInputProps> = ({
  id: externalId,
  label,
  ariaLabel,
  value,
  onChange,
  min,
  max,
  softMaxWarning,
  step = 'any',
  integer = false,
  unit,
  helperText,
  disabled = false,
  className = '',
  compact = false,
}) => {
  const autoId = useId();
  const inputId = externalId || autoId;
  const [isFocused, setIsFocused] = useState(false);
  const [draft, setDraft] = useState<string>(String(value));

  const displayValue = isFocused ? draft : String(value);

  const parsedDraft = Number(draft.replace(',', '.'));
  const isInvalid =
    isFocused &&
    draft.trim() !== '' &&
    (!Number.isFinite(parsedDraft) ||
      (min !== undefined && parsedDraft < min) ||
      (max !== undefined && parsedDraft > max));

  const showSoftWarning =
    softMaxWarning && max !== undefined && Number.isFinite(value) && value > max;

  const handleFocus = () => {
    setIsFocused(true);
    setDraft(String(value));
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setDraft(raw);

    if (raw.trim() === '') return;
    const normalized = raw.replace(',', '.');
    const parsed = integer ? parseInt(normalized, 10) : parseFloat(normalized);
    if (!Number.isFinite(parsed)) return;

    // Live-commit valid numbers without snapping mid-keystroke if user is still typing digits
    if (min !== undefined && parsed < min) return;
    onChange(parsed);
  };

  const handleBlur = () => {
    setIsFocused(false);
    const normalized = draft.replace(',', '.').trim();
    const parsed = integer ? parseInt(normalized, 10) : parseFloat(normalized);

    if (!Number.isFinite(parsed)) {
      setDraft(String(value));
      return;
    }

    let next = integer ? Math.round(parsed) : parsed;
    if (min !== undefined && next < min) next = min;
    onChange(next);
    setDraft(String(next));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      (e.currentTarget as HTMLInputElement).blur();
    }
  };

  return (
    <div className={compact ? 'inline-flex flex-col' : 'flex flex-col gap-1'}>
      {label && (
        <label
          htmlFor={inputId}
          className="text-xs font-medium text-slate-700 dark:text-slate-300"
        >
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        <input
          id={inputId}
          type="text"
          inputMode={integer ? 'numeric' : 'decimal'}
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          aria-label={!label ? ariaLabel : undefined}
          aria-invalid={isInvalid || Boolean(showSoftWarning)}
          value={displayValue}
          onFocus={handleFocus}
          onChange={handleChange}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          data-step={step}
          className={`w-full font-mono num-tabular rounded-lg border bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100 transition-colors ${
            compact ? 'px-2 py-1.5 text-xs min-h-[34px]' : 'px-3 py-2 text-sm min-h-[40px]'
          } ${unit ? 'pr-12' : ''} ${
            isInvalid || showSoftWarning
              ? 'border-amber-600 dark:border-amber-400'
              : 'border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600'
          } disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
        />
        {unit && (
          <span className="pointer-events-none absolute right-2.5 text-xs font-mono text-slate-500 dark:text-slate-400">
            {unit}
          </span>
        )}
      </div>
      {isInvalid && min !== undefined && Number.isFinite(parsedDraft) && parsedDraft < min && (
        <p className="text-xs text-amber-700 dark:text-amber-400">
          Min: {min}
        </p>
      )}
      {showSoftWarning && (
        <p className="text-xs text-amber-700 dark:text-amber-400">{softMaxWarning}</p>
      )}
      {helperText && !isInvalid && !showSoftWarning && (
        <p className="text-xs text-slate-600 dark:text-slate-400">{helperText}</p>
      )}
    </div>
  );
};
