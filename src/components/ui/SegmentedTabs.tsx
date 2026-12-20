export interface TabOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedTabsProps<T extends string> {
  options: TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
}

export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: SegmentedTabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="inline-flex rounded-btn border border-border bg-surface p-1 gap-1"
    >
      {options.map((option) => {
        const isActive = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(option.value)}
            className={`min-h-[40px] md:min-h-[36px] rounded-btn px-4 text-sm font-medium transition-colors duration-150 ease-out ${
              isActive
                ? 'bg-pink text-bg'
                : 'text-muted hover:text-text hover:bg-surface-2'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
