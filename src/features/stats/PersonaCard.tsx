import { Download } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Chip } from '../../components/ui/Chip';
import type { PersonaResult } from '../../lib/persona';
import { PersonaEmblem } from './PersonaEmblem';

interface PersonaCardProps {
  persona: PersonaResult;
  totalHours: number;
  topGenres: string[];
  loggedCount?: number;
  compact?: boolean;
  onDownload?: () => void;
  isDownloading?: boolean;
}

export function PersonaCard({
  persona,
  totalHours,
  topGenres,
  loggedCount = 0,
  compact = false,
  onDownload,
  isDownloading = false,
}: PersonaCardProps) {
  const isNewcomer = persona.key === 'newcomer';
  const clampedCount = Math.min(10, Math.max(0, loggedCount));
  const remaining = Math.max(0, 10 - clampedCount);
  const progressPct = Math.round((clampedCount / 10) * 100);

  return (
    <div className="rounded-card border border-border bg-surface p-5 space-y-4">
      {compact ? (
        <div className="space-y-2.5">
          <div className="flex items-center gap-2.5">
            <PersonaEmblem personaKey={persona.key} size="sm" />
            <p className="text-xs font-medium uppercase tracking-wider text-teal">
              Viewer Persona
            </p>
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold leading-snug text-text [overflow-wrap:normal]">
              {persona.name}
            </h2>
            <p className="text-sm text-muted">{persona.blurb}</p>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-4">
          <PersonaEmblem personaKey={persona.key} size="md" />
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-xs font-medium uppercase tracking-wider text-teal">
              Viewer Persona
            </p>
            <h2 className="font-display text-lg font-bold text-text md:text-xl">
              {persona.name}
            </h2>
            <p className="text-sm text-muted">{persona.blurb}</p>
          </div>
        </div>
      )}

      {isNewcomer ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-medium">
            <span className="text-teal">{clampedCount} of 10 titles logged</span>
          </div>
          <div
            role="progressbar"
            aria-label="Titles logged toward unlocking viewer persona"
            aria-valuenow={clampedCount}
            aria-valuemin={0}
            aria-valuemax={10}
            className="h-2 w-full overflow-hidden rounded-full bg-surface-2"
          >
            <div
              className="h-full rounded-full bg-teal transition-all duration-200 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="text-xs text-muted">
            Log {remaining} more to unlock your viewer character.
          </p>
        </div>
      ) : persona.reasons.length > 0 ? (
        <ul className="space-y-1 text-sm text-text">
          {persona.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-display text-sm font-bold text-teal">
            {totalHours} h
          </span>
          {topGenres.slice(0, 3).map((genre) => (
            <Chip key={genre}>{genre}</Chip>
          ))}
        </div>

        {onDownload ? (
          <Button
            variant="secondary"
            onClick={onDownload}
            isLoading={isDownloading}
            loadingLabel="Exporting..."
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download card
          </Button>
        ) : null}
      </div>
    </div>
  );
}
