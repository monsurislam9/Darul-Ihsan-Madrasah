import React, { useState, useEffect } from 'react';
import { toBanglaNumber, parseBanglaNumberInput } from '../utils/formatters';

export interface BanglaNumberInputProps {
  value: number | string | undefined | null;
  onChange: (value: number) => void;
  placeholder?: string;
  className?: string;
  min?: number;
  max?: number;
  required?: boolean;
  disabled?: boolean;
  id?: string;
  name?: string;
  displayMode?: 'bangla' | 'english' | 'auto';
  allowDecimal?: boolean;
}

/**
 * BanglaNumberInput:
 * Replaces standard HTML5 `<input type="number">` which strictly blocks Bengali numerals (০-৯).
 * Works seamlessly with:
 * 1. Mobile phone keyboards (Ridmik, Gboard, Samsung Bangla soft keyboard)
 * 2. Computer Bijoy 52 / Bijoy Bayanno (Unicode & Classic)
 * 3. Standard English 0-9 digits
 * 4. Displays beautiful Bengali numerals (১২০০) while emitting clean JavaScript numbers to parent forms.
 */
export const BanglaNumberInput: React.FC<BanglaNumberInputProps> = ({
  value,
  onChange,
  placeholder,
  className = '',
  min,
  max,
  required = false,
  disabled = false,
  id,
  name,
  displayMode = 'bangla',
  allowDecimal = false,
}) => {
  const formatForDisplay = (val: number | string | undefined | null): string => {
    if (val === undefined || val === null || val === '') return '';
    const num = typeof val === 'number' ? val : parseBanglaNumberInput(val);
    if (isNaN(num)) return '';
    return displayMode === 'bangla' ? toBanglaNumber(num) : String(num);
  };

  const [text, setText] = useState<string>(() => formatForDisplay(value));
  const [isFocused, setIsFocused] = useState(false);

  // Sync external changes when input is not focused
  useEffect(() => {
    if (!isFocused) {
      setText(formatForDisplay(value));
    }
  }, [value, isFocused, displayMode]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;

    // Filter to only digits in English (0-9) and Bengali (০-৯) plus optional decimal
    const regex = allowDecimal ? /[^0-9০-৯.]/g : /[^0-9০-৯]/g;
    const filtered = raw.replace(regex, '');

    // Display as typed or formatted in Bangla
    const displayVal = displayMode === 'bangla' ? toBanglaNumber(filtered) : filtered;
    setText(displayVal);

    if (displayVal.trim() === '') {
      onChange(min !== undefined ? min : 0);
      return;
    }

    const parsed = parseBanglaNumberInput(displayVal);
    if (!isNaN(parsed)) {
      let finalVal = parsed;
      if (max !== undefined && finalVal > max) {
        finalVal = max;
      }
      onChange(finalVal);
    }
  };

  const handleBlur = () => {
    setIsFocused(false);
    if (text.trim() === '') {
      const fallback = min !== undefined ? min : 0;
      setText(formatForDisplay(fallback));
      onChange(fallback);
      return;
    }
    const parsed = parseBanglaNumberInput(text);
    let finalVal = parsed;
    if (min !== undefined && finalVal < min) finalVal = min;
    if (max !== undefined && finalVal > max) finalVal = max;
    setText(formatForDisplay(finalVal));
    onChange(finalVal);
  };

  const handleFocus = () => {
    setIsFocused(true);
  };

  return (
    <input
      type="text"
      inputMode={allowDecimal ? 'decimal' : 'numeric'}
      id={id}
      name={name}
      disabled={disabled}
      required={required}
      placeholder={
        placeholder
          ? displayMode === 'bangla'
            ? toBanglaNumber(placeholder)
            : placeholder
          : undefined
      }
      value={text}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      className={className}
      autoComplete="off"
    />
  );
};
