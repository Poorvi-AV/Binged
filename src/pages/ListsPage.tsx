import { ListVideo } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';

export function ListsPage() {
  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-4">
        <h1 className="font-display text-xl font-bold text-text md:text-2xl">
          Watchlists
        </h1>
        <p className="mt-1 text-sm text-muted">
          Separate lists for movies and series.
        </p>
      </div>

      <EmptyState
        icon={ListVideo}
        title="Watchlists arrive in Phase 4"
        description="Create themed lists, auto-group by genre or language, and pin your top 3 picks."
      />
    </div>
  );
}
