export function timeAgo(
  dateInput: string | Date,
  nowInput: Date = new Date()
): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const diffMs = nowInput.getTime() - date.getTime();

  if (!Number.isFinite(diffMs) || diffMs < 60_000) {
    return 'just now';
  }

  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 60) {
    return `${minutes}m ago`;
  }

  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours}h ago`;
  }

  const days = Math.floor(hours / 24);
  if (days <= 7) {
    return `${days}d ago`;
  }

  const sameYear = date.getFullYear() === nowInput.getFullYear();
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}
