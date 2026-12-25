import { Button } from './Button';
import { ResponsiveModal } from './ResponsiveModal';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
}

export function AboutModal({ open, onClose }: AboutModalProps) {
  return (
    <ResponsiveModal open={open} onClose={onClose} title="About Binged">
      <div className="space-y-5">
        <p className="text-sm text-text">
          Binged is a personal tracker for movies and series with watchlists,
          viewing statistics, and social activity.
        </p>

        <div className="rounded-card border border-border bg-surface-2 p-4 space-y-3">
          <div className="flex items-center gap-3">
            <svg
              width="72"
              height="24"
              viewBox="0 0 72 24"
              fill="none"
              aria-label="TMDB"
              role="img"
              className="shrink-0"
            >
              <rect
                x="0.5"
                y="0.5"
                width="71"
                height="23"
                rx="4"
                stroke="#3EE0C4"
              />
              <text
                x="36"
                y="16"
                textAnchor="middle"
                fill="#3EE0C4"
                fontFamily="sans-serif"
                fontSize="12"
                fontWeight="700"
                letterSpacing="1.5"
              >
                TMDB
              </text>
            </svg>
            <span className="text-xs font-medium text-muted">
              Metadata &amp; artwork provider
            </span>
          </div>

          <p className="text-sm text-muted">
            This product uses the TMDB API but is not endorsed or certified by
            TMDB.
          </p>
          <p className="text-sm text-muted">
            Streaming data provided by{' '}
            <a
              href="https://www.justwatch.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-teal hover:underline"
            >
              JustWatch
            </a>
            .
          </p>
        </div>

        <div className="flex justify-end">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </ResponsiveModal>
  );
}
