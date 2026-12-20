import { useParams } from 'react-router-dom';
import { ListVideo } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';

export function ListDetailPage() {
  const { id } = useParams<{ id: string }>();

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-4">
        <h1 className="font-display text-xl font-bold text-text md:text-2xl">
          List Details
        </h1>
        <p className="mt-1 text-sm text-muted">List ID: {id ?? '—'}</p>
      </div>

      <EmptyState
        icon={ListVideo}
        title="List view arrives in Phase 4"
        description="Manage titles in this collection and pin your top 3 picks."
      />
    </div>
  );
}
