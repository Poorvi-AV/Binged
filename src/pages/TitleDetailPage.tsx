import { useParams } from 'react-router-dom';
import { Film } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';

export function TitleDetailPage() {
  const { type, tmdbId } = useParams<{ type: string; tmdbId: string }>();

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-4">
        <h1 className="font-display text-xl font-bold text-text md:text-2xl">
          Title Details
        </h1>
        <p className="mt-1 text-sm text-muted">
          {type ?? 'title'} #{tmdbId ?? '—'}
        </p>
      </div>

      <EmptyState
        icon={Film}
        title="Title details arrive in Phase 2"
        description="TMDB metadata, title caching, watch logging, and discussion threads will live here."
      />
    </div>
  );
}
