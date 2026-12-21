import type { PersonaKey } from '../../lib/persona';

interface PersonaEmblemProps {
  personaKey: PersonaKey;
  size?: 'sm' | 'md' | 'lg';
}

const sizeClasses = {
  sm: 'h-10 w-10',
  md: 'h-14 w-14',
  lg: 'h-24 w-24',
};

export function PersonaEmblem({ personaKey, size = 'md' }: PersonaEmblemProps) {
  return (
    <div
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-card border border-border bg-surface-2 ${sizeClasses[size]}`}
    >
      <svg
        viewBox="0 0 48 48"
        fill="none"
        className="h-3/4 w-3/4"
      >
        {personaKey === 'newcomer' ? (
          <>
            <circle cx="24" cy="24" r="10" className="stroke-teal" strokeWidth="2.5" />
            <circle cx="24" cy="24" r="3" className="fill-pink" />
          </>
        ) : null}

        {personaKey === 'marathoner' ? (
          <>
            <rect x="8" y="13" width="32" height="6" rx="2" className="fill-teal" />
            <rect x="8" y="22" width="24" height="6" rx="2" className="fill-pink" />
            <rect x="8" y="31" width="32" height="6" rx="2" className="stroke-teal" strokeWidth="2.5" />
          </>
        ) : null}

        {personaKey === 'detective' ? (
          <>
            <circle cx="21" cy="21" r="10" className="stroke-pink" strokeWidth="2.5" />
            <line x1="28.5" y1="28.5" x2="38" y2="38" className="stroke-teal" strokeWidth="3" strokeLinecap="round" />
            <circle cx="21" cy="21" r="3" className="fill-teal" />
          </>
        ) : null}

        {personaKey === 'world_builder' ? (
          <>
            <polygon points="24,6 40,34 8,34" className="stroke-teal" strokeWidth="2.5" />
            <circle cx="24" cy="24" r="5" className="fill-pink" />
            <line x1="8" y1="40" x2="40" y2="40" className="stroke-pink" strokeWidth="2.5" />
          </>
        ) : null}

        {personaKey === 'romantic' ? (
          <>
            <circle cx="18" cy="24" r="10" className="stroke-pink" strokeWidth="2.5" />
            <circle cx="30" cy="24" r="10" className="stroke-teal" strokeWidth="2.5" />
          </>
        ) : null}

        {personaKey === 'laugh_track' ? (
          <>
            <path d="M10 26 C14 36, 34 36, 38 26" className="stroke-pink" strokeWidth="3" strokeLinecap="round" />
            <circle cx="17" cy="17" r="3" className="fill-teal" />
            <circle cx="31" cy="17" r="3" className="fill-teal" />
          </>
        ) : null}

        {personaKey === 'historian' ? (
          <>
            <line x1="10" y1="12" x2="38" y2="12" className="stroke-teal" strokeWidth="2.5" />
            <line x1="15" y1="12" x2="15" y2="36" className="stroke-pink" strokeWidth="2.5" />
            <line x1="24" y1="12" x2="24" y2="36" className="stroke-teal" strokeWidth="2.5" />
            <line x1="33" y1="12" x2="33" y2="36" className="stroke-pink" strokeWidth="2.5" />
            <line x1="10" y1="36" x2="38" y2="36" className="stroke-teal" strokeWidth="2.5" />
          </>
        ) : null}

        {personaKey === 'globetrotter' ? (
          <>
            <circle cx="24" cy="24" r="14" className="stroke-teal" strokeWidth="2.5" />
            <ellipse cx="24" cy="24" rx="6" ry="14" className="stroke-pink" strokeWidth="2" />
            <line x1="10" y1="24" x2="38" y2="24" className="stroke-pink" strokeWidth="2" />
          </>
        ) : null}

        {personaKey === 'explorer' ? (
          <>
            <polygon points="24,7 29,19 41,24 29,29 24,41 19,29 7,24 19,19" className="stroke-teal" strokeWidth="2.5" />
            <circle cx="24" cy="24" r="3.5" className="fill-pink" />
          </>
        ) : null}

        {personaKey === 'allrounder' ? (
          <>
            <rect x="11" y="11" width="11" height="11" rx="2" className="fill-pink" />
            <rect x="26" y="11" width="11" height="11" rx="2" className="stroke-teal" strokeWidth="2.5" />
            <rect x="11" y="26" width="11" height="11" rx="2" className="stroke-teal" strokeWidth="2.5" />
            <rect x="26" y="26" width="11" height="11" rx="2" className="fill-teal" />
          </>
        ) : null}
      </svg>
    </div>
  );
}
