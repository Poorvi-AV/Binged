import { useParams } from 'react-router-dom';
import { User } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';

export function ProfilePage() {
  const { username } = useParams<{ username: string }>();

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-4">
        <h1 className="font-display text-xl font-bold text-text md:text-2xl">
          @{username ?? 'viewer'}
        </h1>
        <p className="mt-1 text-sm text-muted">
          Profile, top-3 shelves, and recent logs.
        </p>
      </div>

      <EmptyState
        icon={User}
        title="Nothing logged yet"
        description="Top-3 movie and series shelves, persona card, and recent activity will appear here."
      />
    </div>
  );
}
