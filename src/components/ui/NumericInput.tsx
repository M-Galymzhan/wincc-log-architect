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

/** 1/60 is stored exactly but shown as 0.0166667. */
function formatValue(value: number): string {
  return Number.isFinite(value) ? String(Number(value.toPrecision(6))) : '';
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
  const [draft, setDraft] = useState<string>(formatValue(value));

  const displayValue = isFocused ? draft : formatValue(value);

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
    setDraft(formatValue(value));
  };

  const parse = (raw: string): number => {
    const normalized = raw.replace(',', '.').trim();
    return integer ? parseInt(normalized, 10) : parseFloat(normalized);
  };

  /** A soft maximum only warns; a hard one is enforced. */
  const hardMax = softMaxWarning ? undefined : max;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setDraft(raw);
    const parsed = parse(raw);
    // Out-of-range values wait for blur, so the text never jumps while the user is typing
    if (!Number.isFinite(parsed)) return;
    if (min !== undefined && parsed < min) return;
    if (hardMax !== undefined && parsed > hardMax) return;
    onChange(parsed);
  };

  const handleBlur = () => {
    setIsFocused(false);
    const parsed = parse(draft);
    // Leaving an untouched field must not round or rewrite the stored value
    if (!Number.isFinite(parsed) || draft === formatValue(value)) return;
    let next = integer ? Math.round(parsed) : parsed;
    if (min !== undefined && next < min) next = min;
    if (hardMax !== undefined && next > hardMax) next = hardMax;
    onChange(next);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      (e.currentTarget as HTMLInputElement).blur();
    }
  };

  return (
    <div className={compact ? 'flex flex-col gap-1 min-w-0' : 'flex flex-col gap-1'}>
      {label && (
        <label
          htmlFor={inputId}
          className={
            compact
              ? 'text-[11px] text-slate-600 dark:text-slate-400'
              : 'text-xs font-medium text-slate-700 dark:text-slate-300'
          }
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
            compact ? 'px-2 py-1.5 text-xs min-h-[36px]' : 'px-3 py-2 text-sm min-h-[40px]'
          } ${unit ? (compact ? 'pr-8' : 'pr-12') : ''} ${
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
      {isInvalid && hardMax !== undefined && Number.isFinite(parsedDraft) && parsedDraft > hardMax && (
        <p className="text-xs text-amber-700 dark:text-amber-400">Max: {hardMax}</p>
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
