const FRIENDLY_DATE_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/**
 * Formats an ISO date string (YYYY-MM-DD or timestamp) as "21 Dec 2026".
 */
export function formatFriendlyDate(dateStr: string): string {
  if (!dateStr) return '';
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  const date = dateOnlyMatch
    ? new Date(
        Number(dateOnlyMatch[1]),
        Number(dateOnlyMatch[2]) - 1,
        Number(dateOnlyMatch[3])
      )
    : new Date(dateStr);

  if (Number.isNaN(date.getTime())) {
    return dateStr;
  }

  return FRIENDLY_DATE_FORMATTER.format(date);
}
