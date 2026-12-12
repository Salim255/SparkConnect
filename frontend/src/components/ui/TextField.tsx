import { useId, type ComponentProps, type ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface TextFieldProps extends Omit<ComponentProps<'input'>, 'id'> {
  label: string;
  error?: string;
  hint?: ReactNode;
  /** Rendered inside the input on the right (e.g. a visibility toggle). */
  trailing?: ReactNode;
  id?: string;
}

const inputClasses = (invalid: boolean, hasTrailing = false) =>
  cn(
    'block h-12 w-full rounded-2xl border bg-white/90 px-4 text-[15px] text-ink-900 shadow-sm transition',
    'placeholder:text-ink-400 focus:outline-none focus:ring-4',
    invalid
      ? 'border-blush-400 focus:border-blush-500 focus:ring-blush-100'
      : 'border-ink-200 hover:border-ink-300 focus:border-iris-400 focus:ring-iris-100',
    hasTrailing && 'pr-12',
  );

/** Accessible labelled input with inline hint and error messaging. */
export function TextField({
  label,
  error,
  hint,
  trailing,
  id,
  className,
  ...props
}: TextFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;

  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={inputId} className="block text-sm font-medium text-ink-700">
        {label}
      </label>
      <div className="relative">
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={cn(errorId, hintId) || undefined}
          className={inputClasses(Boolean(error), Boolean(trailing))}
          {...props}
        />
        {trailing ? (
          <div className="absolute inset-y-0 right-1.5 flex items-center">{trailing}</div>
        ) : null}
      </div>
      {error ? (
        <p id={errorId} className="flex items-center gap-1.5 text-sm text-blush-700">
          <svg
            className="size-4 shrink-0"
            viewBox="0 0 20 20"
            fill="currentColor"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm.75-11.5a.75.75 0 0 0-1.5 0v4a.75.75 0 0 0 1.5 0v-4ZM10 15a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"
              clipRule="evenodd"
            />
          </svg>
          {error}
        </p>
      ) : null}
      {hint ? (
        <div id={hintId} className="text-sm text-ink-500">
          {hint}
        </div>
      ) : null}
    </div>
  );
}
