import { forwardRef, type InputHTMLAttributes } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, id, error, className = '', ...props },
  ref
) {
  const inputId = id ?? label.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const errorId = error ? `${inputId}-error` : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-medium text-text">
        {label}
      </label>
      <input
        ref={ref}
        id={inputId}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={errorId}
        className={`h-11 rounded-btn bg-surface-2 border border-border px-3 text-base text-text placeholder:text-muted transition-colors duration-150 ease-out ${
          error ? 'border-pink' : 'focus:border-teal'
        } ${className}`}
        {...props}
      />
      {error ? (
        <p id={errorId} className="text-xs text-pink" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
});
