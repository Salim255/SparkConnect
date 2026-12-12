import { useId, useState } from 'react';
import { TextField, type TextFieldProps } from './TextField';

type PasswordFieldProps = Omit<TextFieldProps, 'type' | 'trailing'>;

/** Password input with an accessible show/hide toggle. */
export function PasswordField({ id, ...props }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <TextField
      {...props}
      id={inputId}
      type={visible ? 'text' : 'password'}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      trailing={
        <button
          type="button"
          onClick={() => setVisible((value) => !value)}
          aria-label={
            visible ? `Hide ${props.label.toLowerCase()}` : `Show ${props.label.toLowerCase()}`
          }
          aria-pressed={visible}
          aria-controls={inputId}
          className="grid size-9 place-items-center rounded-xl text-ink-400 transition hover:bg-iris-50 hover:text-iris-600 focus-visible:outline-2 focus-visible:outline-iris-500"
        >
          <svg
            className="size-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            {visible ? (
              <>
                <path d="M3 3l18 18" />
                <path d="M10.6 5.1A9.9 9.9 0 0 1 12 5c5 0 8.6 3.4 9.8 7-.4 1.2-1.1 2.4-2 3.4M6.1 6.1C4.2 7.4 2.8 9.4 2.2 12c1.2 3.6 4.8 7 9.8 7 1.9 0 3.6-.5 5-1.3" />
                <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
              </>
            ) : (
              <>
                <path d="M2.2 12C3.4 8.4 7 5 12 5s8.6 3.4 9.8 7c-1.2 3.6-4.8 7-9.8 7s-8.6-3.4-9.8-7Z" />
                <circle cx="12" cy="12" r="3" />
              </>
            )}
          </svg>
        </button>
      }
    />
  );
}
