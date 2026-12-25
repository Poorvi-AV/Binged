import { useId, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Star } from 'lucide-react';
import { snapRating } from '../../lib/rating';

interface RatingProps {
  mode?: 'display' | 'input';
  value: number | null;
  onChange?: (next: number | null) => void;
  label?: string;
  size?: 'sm' | 'md';
}

export function Rating({
  mode = 'display',
  value,
  onChange,
  label = 'Rating',
  size = 'md',
}: RatingProps) {
  const shouldReduceMotion = useReducedMotion();
  const [popStar, setPopStar] = useState<number | null>(null);
  const clipPrefix = useId();

  const starSize = size === 'sm' ? 'h-4 w-4' : 'h-7 w-7';
  const displayValue = value ?? 0;

  const commitValue = (next: number | null, starIndex?: number) => {
    if (!onChange) return;
    onChange(next);
    if (next !== null && starIndex !== undefined && !shouldReduceMotion) {
      setPopStar(starIndex);
    }
  };

  const handleStarClick = (event: MouseEvent<HTMLButtonElement>, starIndex: number) => {
    if (mode !== 'input' || !onChange) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const clickX = event.clientX - rect.left;
    const isLeftHalf = clickX < rect.width / 2;
    const raw = isLeftHalf ? starIndex - 0.5 : starIndex;
    const snapped = snapRating(raw);

    // Tapping the current value again clears the rating
    if (value === snapped) {
      commitValue(null);
    } else {
      commitValue(snapped, starIndex);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (mode !== 'input' || !onChange) return;

    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault();
      const next = value === null ? 0.5 : snapRating(value + 0.5);
      commitValue(next, Math.ceil(next));
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault();
      if (value === null || value <= 0.5) {
        commitValue(null);
      } else {
        const next = snapRating(value - 0.5);
        commitValue(next, Math.ceil(next));
      }
    } else if (event.key === 'Home' || event.key === 'Backspace' || event.key === 'Delete') {
      event.preventDefault();
      commitValue(null);
    } else if (event.key === 'End') {
      event.preventDefault();
      commitValue(5, 5);
    }
  };

  const valueText = value !== null ? `${value.toFixed(1)} out of 5` : 'No rating';

  if (mode === 'display') {
    if (value === null || value <= 0) {
      return null;
    }

    return (
      <div className="inline-flex items-center gap-1.5" aria-label={valueText}>
        <div className="flex items-center gap-0.5" aria-hidden="true">
          {[1, 2, 3, 4, 5].map((starIndex) => {
            const fillFraction = Math.min(1, Math.max(0, displayValue - (starIndex - 1)));
            const clipId = `${clipPrefix}-star-${starIndex}`;
            return (
              <span key={starIndex} className={`relative inline-block ${starSize}`}>
                <Star className={`${starSize} text-border`} />
                {fillFraction > 0 ? (
                  <span
                    className="absolute inset-0 overflow-hidden"
                    style={{ width: `${fillFraction * 100}%` }}
                  >
                    <Star
                      aria-labelledby={clipId}
                      className={`${starSize} fill-pink text-pink`}
                    />
                  </span>
                ) : null}
              </span>
            );
          })}
        </div>
        {value !== null ? (
          <span className="font-display text-sm font-medium text-pink">
            {value.toFixed(1)}
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={5}
        aria-valuenow={displayValue}
        aria-valuetext={valueText}
        onKeyDown={handleKeyDown}
        className="inline-flex items-center gap-1 rounded-btn p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal"
      >
        {[1, 2, 3, 4, 5].map((starIndex) => {
          const fillFraction = Math.min(1, Math.max(0, displayValue - (starIndex - 1)));
          const isPopping = popStar === starIndex && !shouldReduceMotion;

          return (
            <motion.button
              key={starIndex}
              type="button"
              tabIndex={-1}
              aria-label={`Rate ${starIndex} stars`}
              onClick={(e) => handleStarClick(e, starIndex)}
              animate={isPopping ? { scale: [1, 1.2, 1] } : { scale: 1 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              onAnimationComplete={() => {
                if (popStar === starIndex) {
                  setPopStar(null);
                }
              }}
              className="relative flex h-11 w-10 items-center justify-center rounded-btn transition-transform duration-150 ease-out hover:scale-105"
            >
              <span className={`relative inline-block ${starSize}`}>
                <Star className={`${starSize} text-border`} aria-hidden="true" />
                {fillFraction > 0 ? (
                  <span
                    className="absolute inset-0 overflow-hidden"
                    style={{ width: `${fillFraction * 100}%` }}
                  >
                    <Star
                      className={`${starSize} fill-pink text-pink`}
                      aria-hidden="true"
                    />
                  </span>
                ) : null}
              </span>
            </motion.button>
          );
        })}
      </div>

      <span className="min-w-[3.5rem] text-sm font-medium text-muted">
        {value !== null ? (
          <span className="font-display text-base font-bold text-pink">
            {value.toFixed(1)}
          </span>
        ) : (
          'Unrated'
        )}
      </span>

      {value !== null ? (
        <button
          type="button"
          onClick={() => commitValue(null)}
          className="min-h-[44px] px-2 text-xs font-medium text-muted hover:text-text"
        >
          Clear
        </button>
      ) : null}
    </div>
  );
}
