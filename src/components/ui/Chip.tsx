import type { ReactNode } from 'react';

type ChipVariant = 'neutral' | 'teal' | 'pink';

interface ChipProps {
  children: ReactNode;
  variant?: ChipVariant;
  className?: string;
}

const variantClasses: Record<ChipVariant, string> = {
  neutral: 'bg-surface-2 text-text border-border',
  teal: 'bg-surface-2 text-teal border-teal',
  pink: 'bg-surface-2 text-pink border-pink',
};

export function Chip({ children, variant = 'neutral', className = '' }: ChipProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium ${variantClasses[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
