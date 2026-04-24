import React, { useState, useRef } from 'react';
import { X } from 'lucide-react';
import { clsx } from 'clsx';

interface ArrayInputProps {
  label?: string;
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  error?: string;
  hint?: string;
  options?: string[]; // predefined options for a datalist
  /** If provided, each tag is validated. Invalid tags are shown in red. */
  validate?: (v: string) => boolean;
  /** When true the input is locked — existing tags can be removed but nothing can be added. */
  disabled?: boolean;
  /** Message shown below the field when disabled. */
  disabledReason?: string;
}

export function ArrayInput({
  label,
  value,
  onChange,
  placeholder = 'Type and press Enter…',
  error,
  hint,
  options,
  validate,
  disabled = false,
  disabledReason,
}: ArrayInputProps) {
  const [inputValue, setInputValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = label ? `datalist-${label.replace(/\s+/g, '-')}` : undefined;

  function addItem(raw: string) {
    const trimmed = raw.trim().replace(/,$/, '');
    if (!trimmed || value.includes(trimmed)) return;
    onChange([...value, trimmed]);
    setInputValue('');
  }

  function removeItem(item: string) {
    onChange(value.filter((v) => v !== item));
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addItem(inputValue);
    } else if (e.key === 'Backspace' && inputValue === '' && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  }

  return (
    <div className="flex flex-col gap-1">
      {label && <label className="text-sm font-medium text-gray-300">{label}</label>}
      <div
        className={clsx(
          'flex flex-wrap gap-1.5 min-h-[40px] border rounded-lg px-3 py-2',
          disabled
            ? 'bg-gray-900/50 border-gray-700 cursor-not-allowed opacity-60'
            : 'bg-gray-800 border-gray-600 focus-within:ring-2 focus-within:ring-brand-500 focus-within:border-transparent',
          error ? 'border-red-500' : ''
        )}
        onClick={() => { if (!disabled) inputRef.current?.focus(); }}
      >
        {value.map((item) => {
          const isInvalid = validate ? !validate(item) : false;
          return (
            <span
              key={item}
              title={isInvalid ? 'Invalid value' : undefined}
              className={clsx(
                'inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs border',
                isInvalid
                  ? 'bg-red-900/40 text-red-300 border-red-600/60'
                  : 'bg-brand-700/40 text-brand-300 border-brand-600/50'
              )}
            >
              {item}
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); removeItem(item); }}
                className={clsx(isInvalid ? 'text-red-400 hover:text-white' : 'text-brand-400 hover:text-white')}
              >
                <X size={10} />
              </button>
            </span>
          );
        })}
        {!disabled && (
          <input
            ref={inputRef}
            list={listId}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            onBlur={() => { if (inputValue.trim()) addItem(inputValue); }}
            placeholder={value.length === 0 ? placeholder : ''}
            className="flex-1 min-w-[120px] bg-transparent text-sm text-white placeholder-gray-500 outline-none"
          />
        )}
        {disabled && value.length === 0 && (
          <span className="text-xs text-gray-600 self-center">—</span>
        )}
      </div>
      {options && !disabled && (
        <datalist id={listId}>
          {options.map((o) => <option key={o} value={o} />)}
        </datalist>
      )}
      {disabled && disabledReason && (
        <p className="text-xs text-amber-400">{disabledReason}</p>
      )}
      {error && <p className="text-xs text-red-400">{error}</p>}
      {!error && !disabled && validate && value.some((v) => !validate(v)) && (
        <p className="text-xs text-red-400">One or more values are invalid (highlighted in red)</p>
      )}
      {hint && !error && !disabled && <p className="text-xs text-gray-500">{hint}</p>}
    </div>
  );
}
