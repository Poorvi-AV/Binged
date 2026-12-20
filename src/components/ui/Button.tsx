import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'ghost';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  isLoading?: boolean;
  loadingLabel?: string;
  children: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-pink text-bg hover:opacity-90 active:opacity-80',
  secondary: 'bg-surface-2 text-text border border-border hover:bg-surface',
  ghost: 'bg-transparent text-muted hover:text-text hover:bg-surface-2',
};

export function Button({
  variant = 'primary',
  isLoading = false,
  loadingLabel = 'Working...',
  disabled,
  className = '',
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  const isDisabled = disabled || isLoading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={isLoading || undefined}
      className={`inline-flex items-center justify-center gap-2 rounded-btn h-11 md:h-10 min-w-[44px] px-4 font-sans text-sm font-medium transition-opacity duration-150 ease-out disabled:opacity-50 disabled:cursor-not-allowed ${variantClasses[variant]} ${className}`}
      {...props}
    >
      {isLoading ? loadingLabel : children}
    </button>
  );
}
