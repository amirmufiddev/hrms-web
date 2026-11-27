'use client';

import { cn } from '@/lib/utils';
import {
  formatAmountDisplay,
  formatPhoneDisplay,
  parseAmountInput,
  parsePhoneInput,
  type InputMaskType,
} from '@/lib/input-mask';
import { forwardRef, useCallback, type ChangeEvent, type ReactNode } from 'react';

interface MaskedInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  error?: string;
  mask?: InputMaskType;
  amountDecimals?: number;
  /** Teks/icon di kiri input (mis. prefix Rp) */
  leadingAddon?: ReactNode;
  onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
}

function useMaskedInputState(
  mask: InputMaskType | undefined,
  amountDecimals: number,
  type: React.InputHTMLAttributes<HTMLInputElement>['type'],
  value: MaskedInputProps['value'],
  onChange: MaskedInputProps['onChange'],
) {
  const isPhone = mask === 'phone' || type === 'tel';
  const isAmount = mask === 'amount';

  const displayValue =
    value === undefined || value === null
      ? ''
      : isPhone
        ? formatPhoneDisplay(String(value))
        : isAmount
          ? formatAmountDisplay(String(value), amountDecimals)
          : String(value);

  const handleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      if (!onChange) return;
      const raw = isPhone
        ? parsePhoneInput(event.target.value)
        : isAmount
          ? parseAmountInput(event.target.value, amountDecimals)
          : event.target.value;

      onChange({
        ...event,
        target: { ...event.target, value: raw },
        currentTarget: { ...event.currentTarget, value: raw },
      });
    },
    [onChange, isPhone, isAmount, amountDecimals],
  );

  const inputType = isPhone || isAmount ? 'text' : type;

  const inputMode: React.HTMLAttributes<HTMLInputElement>['inputMode'] = isPhone
    ? 'tel'
    : isAmount
      ? 'decimal'
      : undefined;

  return { displayValue, handleChange, inputType, inputMode, isPhone, isAmount };
}

/** Input dengan masking tanpa wrapper label (untuk form custom layout). */
export const MaskedInput = forwardRef<HTMLInputElement, MaskedInputProps>(
  (
    {
      error,
      className,
      mask,
      amountDecimals = 2,
      leadingAddon,
      value,
      onChange,
      type,
      inputMode,
      ...props
    },
    ref,
  ) => {
    const masked = useMaskedInputState(mask, amountDecimals, type, value, onChange);

    const inputEl = (
      <input
        ref={ref}
        className={cn(
          'input w-full',
          leadingAddon && 'pl-11',
          error && 'border-red-400 focus:ring-red-500/20 focus:border-red-500',
          className,
        )}
        type={masked.inputType}
        inputMode={masked.inputMode ?? inputMode}
        value={masked.displayValue}
        onChange={masked.handleChange}
        {...props}
      />
    );

    if (!leadingAddon) return inputEl;

    return (
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-sm font-semibold text-warm-500">
          {leadingAddon}
        </span>
        {inputEl}
      </div>
    );
  },
);

MaskedInput.displayName = 'MaskedInput';

interface InputProps extends MaskedInputProps {
  label?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, className, ...props }, ref) => {
    return (
      <div className="space-y-1.5">
        {label && <label className="label">{label}</label>}
        <MaskedInput ref={ref} error={error} className={className} {...props} />
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>
    );
  },
);

Input.displayName = 'Input';

export function PhoneInput(props: Omit<InputProps, 'mask' | 'type'>) {
  return <Input mask="phone" type="tel" autoComplete="tel" {...props} />;
}

export function AmountInput(props: Omit<InputProps, 'mask'>) {
  return <Input mask="amount" {...props} />;
}
