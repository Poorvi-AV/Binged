import { forwardRef, type InputHTMLAttributes } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  prefix?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, id, error, prefix, className = '', ...props },
  ref
) {
  const inputId = id ?? label.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const errorId = error ? `${inputId}-error` : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-medium text-text">
        {label}
      </label>
      <div className="relative flex items-center">
        {prefix ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-3 text-base text-muted select-none"
          >
            {prefix}
          </span>
        ) : null}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={errorId}
          className={`h-11 w-full rounded-btn bg-surface-2 border border-border px-3 text-base text-text placeholder:text-muted transition-colors duration-150 ease-out ${
            prefix ? 'pl-8' : ''
          } ${error ? 'border-pink' : 'focus:border-teal'} ${className}`}
          {...props}
        />
      </div>
      {error ? (
        <p id={errorId} className="text-xs text-pink" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
});
