interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className = '' }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-card bg-surface-2 ${className}`}
    />
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-6" aria-label="Loading content">
      <div className="space-y-2">
        <Skeleton className="h-8 w-48 rounded-btn" />
        <Skeleton className="h-4 w-72 rounded-btn" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-36 w-full" />
        <Skeleton className="h-36 w-full" />
        <Skeleton className="h-36 w-full" />
      </div>
    </div>
  );
}
