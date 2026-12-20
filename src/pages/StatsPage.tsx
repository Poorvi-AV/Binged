import { BarChart3 } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';

export function StatsPage() {
  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-4">
        <h1 className="font-display text-xl font-bold text-text md:text-2xl">
          Stats &amp; Persona
        </h1>
        <p className="mt-1 text-sm text-muted">
          Hours watched, genre breakdown, and monthly activity.
        </p>
      </div>

      <EmptyState
        icon={BarChart3}
        title="Dashboard arrives in Phase 5"
        description="Track total hours, movie vs series counts, genre charts, and your viewer persona."
      />
    </div>
  );
}
