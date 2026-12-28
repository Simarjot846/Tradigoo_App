'use client';

import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface QuantitySelectorProps {
  value: number;
  min?: number;
  max?: number;
  unit?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
  onChange: (nextQuantity: number) => void;
  onValidationMessage?: (message: string) => void;
  className?: string;
  ariaLabelPrefix?: string;
}

const MAX_SAFE_ORDER_QTY = 1_000_000;

export function clampQuantity(
  raw: number,
  min: number,
  max?: number
): { value: number; message?: string } {
  const safeMin = Math.max(1, Math.floor(Number.isFinite(min) ? min : 1));
  const safeMax =
    typeof max === 'number' && Number.isFinite(max) && max > 0
      ? Math.min(Math.floor(max), MAX_SAFE_ORDER_QTY)
      : MAX_SAFE_ORDER_QTY;

  if (!Number.isFinite(raw) || raw < safeMin) {
    return {
      value: safeMin,
      message: `Minimum order quantity is ${safeMin}.`,
    };
  }
  const intVal = Math.floor(raw);
  if (intVal > safeMax) {
    return {
      value: safeMax,
      message:
        safeMax < MAX_SAFE_ORDER_QTY
          ? `Only ${safeMax} available in stock.`
          : `Maximum allowed quantity per order is ${safeMax.toLocaleString('en-IN')}.`,
    };
  }
  return { value: intVal };
}

/**
 * Standardized Tradigoo quantity control:
 *   [ − ]  [ editable numeric input ]  [ + ]
 * Strictly excludes bulk shortcuts (+10, -10, +100).
 */
export function QuantitySelector({
  value,
  min = 1,
  max,
  unit,
  disabled = false,
  size = 'md',
  onChange,
  onValidationMessage,
  className,
  ariaLabelPrefix = 'Quantity',
}: QuantitySelectorProps) {
  const safeMin = Math.max(1, Math.floor(Number.isFinite(min) ? min : 1));
  const safeMax =
    typeof max === 'number' && Number.isFinite(max) && max >= 0
      ? Math.min(Math.floor(max), MAX_SAFE_ORDER_QTY)
      : MAX_SAFE_ORDER_QTY;

  const [draft, setDraft] = useState<string>(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commitValue = (rawInput: string) => {
    const trimmed = rawInput.trim();
    if (!trimmed) {
      setDraft(String(safeMin));
      if (value !== safeMin) onChange(safeMin);
      onValidationMessage?.(`Quantity reset to minimum (${safeMin}).`);
      return;
    }

    const parsed = Number.parseInt(trimmed, 10);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setDraft(String(safeMin));
      if (value !== safeMin) onChange(safeMin);
      onValidationMessage?.(`Minimum order quantity is ${safeMin}.`);
      return;
    }

    const clamped = clampQuantity(parsed, safeMin, safeMax > 0 ? safeMax : undefined);
    setDraft(String(clamped.value));
    if (clamped.message) onValidationMessage?.(clamped.message);
    if (clamped.value !== value) onChange(clamped.value);
  };

  const handleStep = (delta: -1 | 1) => {
    if (disabled) return;
    const candidate = value + delta;
    if (delta === -1 && candidate < safeMin) {
      onValidationMessage?.(`Minimum order quantity is ${safeMin}.`);
      return;
    }
    if (delta === 1 && safeMax > 0 && candidate > safeMax) {
      onValidationMessage?.(
        safeMax < MAX_SAFE_ORDER_QTY
          ? `Only ${safeMax} available in stock.`
          : `Maximum allowed quantity is ${safeMax.toLocaleString('en-IN')}.`
      );
      return;
    }
    const clamped = clampQuantity(candidate, safeMin, safeMax > 0 ? safeMax : undefined);
    setDraft(String(clamped.value));
    onChange(clamped.value);
  };

  const isSmall = size === 'sm';
  const isOutOfStock = safeMax === 0;

  return (
    <div className={cn('inline-flex items-center gap-1.5', className)}>
      <div
        className={cn(
          'inline-flex items-center rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 p-0.5 shadow-xs',
          disabled || isOutOfStock ? 'opacity-60' : ''
        )}
      >
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => handleStep(-1)}
          disabled={disabled || isOutOfStock || value <= safeMin}
          aria-label={`Decrease ${ariaLabelPrefix.toLowerCase()}`}
          className={cn(
            'rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 shrink-0',
            isSmall ? 'h-8 w-8' : 'h-10 w-10'
          )}
        >
          <Minus className={isSmall ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
        </Button>

        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          value={draft}
          disabled={disabled || isOutOfStock}
          aria-label={ariaLabelPrefix}
          onChange={(e) => {
            const digitsOnly = e.target.value.replace(/[^\d]/g, '').slice(0, 7);
            setDraft(digitsOnly);
            if (!digitsOnly) return;
            const parsed = Number.parseInt(digitsOnly, 10);
            if (Number.isFinite(parsed) && parsed >= safeMin && (safeMax === 0 || parsed <= safeMax)) {
              if (parsed !== value) onChange(parsed);
            }
          }}
          onBlur={() => commitValue(draft)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.currentTarget.blur();
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              handleStep(1);
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              handleStep(-1);
            }
          }}
          className={cn(
            'bg-transparent text-center font-mono font-semibold text-slate-900 dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/40 rounded-md',
            isSmall ? 'w-12 h-8 text-sm' : 'w-16 h-10 text-base'
          )}
        />

        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => handleStep(1)}
          disabled={disabled || isOutOfStock || (safeMax > 0 && value >= safeMax)}
          aria-label={`Increase ${ariaLabelPrefix.toLowerCase()}`}
          className={cn(
            'rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 shrink-0',
            isSmall ? 'h-8 w-8' : 'h-10 w-10'
          )}
        >
          <Plus className={isSmall ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
        </Button>
      </div>

      {unit && (
        <span className="text-xs font-medium text-slate-500 dark:text-zinc-400 whitespace-nowrap">
          {unit}
        </span>
      )}
    </div>
  );
}
