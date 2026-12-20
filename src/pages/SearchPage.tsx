import { Search } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';

export function SearchPage() {
  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-4">
        <h1 className="font-display text-xl font-bold text-text md:text-2xl">
          Search &amp; Discover
        </h1>
        <p className="mt-1 text-sm text-muted">
          Find movies and series on TMDB.
        </p>
      </div>

      <EmptyState
        icon={Search}
        title="Discovery arrives in Phase 2"
        description="Search for movies and series, browse trending titles, and open title detail pages."
      />
    </div>
  );
}
