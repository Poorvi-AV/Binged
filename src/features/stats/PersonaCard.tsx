import { Download } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Chip } from '../../components/ui/Chip';
import type { PersonaResult } from '../../lib/persona';
import { PersonaEmblem } from './PersonaEmblem';

interface PersonaCardProps {
  persona: PersonaResult;
  totalHours: number;
  topGenres: string[];
  compact?: boolean;
  onDownload?: () => void;
  isDownloading?: boolean;
}

export function PersonaCard({
  persona,
  totalHours,
  topGenres,
  compact = false,
  onDownload,
  isDownloading = false,
}: PersonaCardProps) {
  return (
    <div className="rounded-card border border-border bg-surface p-5 space-y-4">
      <div className="flex items-start gap-4">
        <PersonaEmblem personaKey={persona.key} size={compact ? 'sm' : 'md'} />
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

      {persona.reasons.length > 0 ? (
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
