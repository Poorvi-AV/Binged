import { useRef, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface HorizontalRailProps {
  ariaLabel: string;
  children: ReactNode;
}

export function HorizontalRail({ ariaLabel, children }: HorizontalRailProps) {
  const trackRef = useRef<HTMLDivElement>(null);

  const scrollByAmount = (direction: 'left' | 'right') => {
    const el = trackRef.current;
    if (!el) return;
    const distance = Math.max(260, Math.floor(el.clientWidth * 0.75));
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({
      left: direction === 'left' ? -distance : distance,
      behavior: prefersReduced ? 'auto' : 'smooth',
    });
  };

  return (
    <div className="relative group/rail" role="region" aria-label={ariaLabel}>
      <button
        type="button"
        aria-label={`Scroll ${ariaLabel} left`}
        onClick={() => scrollByAmount('left')}
        className="hidden md:flex absolute -left-3 top-[38%] z-10 h-10 w-10 -translate-y-1/2 items-center justify-center rounded-btn border border-border bg-surface text-text opacity-0 transition-opacity duration-150 ease-out hover:bg-surface-2 group-hover/rail:opacity-100 focus-visible:opacity-100"
      >
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
      </button>

      <div
        ref={trackRef}
        className="rail-scroll flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 scroll-smooth"
      >
        {children}
      </div>

      <button
        type="button"
        aria-label={`Scroll ${ariaLabel} right`}
        onClick={() => scrollByAmount('right')}
        className="hidden md:flex absolute -right-3 top-[38%] z-10 h-10 w-10 -translate-y-1/2 items-center justify-center rounded-btn border border-border bg-surface text-text opacity-0 transition-opacity duration-150 ease-out hover:bg-surface-2 group-hover/rail:opacity-100 focus-visible:opacity-100"
      >
        <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}
