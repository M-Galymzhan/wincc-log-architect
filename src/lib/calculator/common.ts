export function safeFinite(val: number | undefined | null, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

export function safeCount(val: number | undefined | null, fallback: number = 0): number {
  return Math.max(0, Math.floor(safeFinite(val, fallback)));
}

/**
 * Resolves the log a tag belongs to. A tag that points to a deleted log falls back to the
 * first one, exactly as the tables show it, so its records are never dropped from the result.
 */
export function resolveLogId(logId: string | undefined, logs: { id: string }[]): string | undefined {
  if (logId && logs.some((log) => log.id === logId)) return logId;
  return logs[0]?.id;
}

/** Groups items by resolved log id in a single pass. */
export function groupByLog<T>(
  items: T[],
  logs: { id: string }[],
  getLogId: (item: T) => string | undefined
): Map<string, T[]> {
  const known = new Set(logs.map((log) => log.id));
  const fallback = logs[0]?.id;
  const groups = new Map<string, T[]>(logs.map((log) => [log.id, []]));
  if (!fallback) return groups;
  items.forEach((item) => {
    const id = getLogId(item);
    groups.get(id && known.has(id) ? id : fallback)!.push(item);
  });
  return groups;
}

export function formatRetention(days: number, lang: 'ru' | 'en'): string {
  if (!Number.isFinite(days)) return '-';
  if (days >= 1) return `${days.toFixed(days >= 10 ? 0 : 1)} ${lang === 'ru' ? 'дн' : 'd'}`;
  const hours = days * 24;
  if (hours >= 1) return `${hours.toFixed(1)} ${lang === 'ru' ? 'ч' : 'h'}`;
  return `${Math.max(1, Math.round(hours * 60))} ${lang === 'ru' ? 'мин' : 'min'}`;
}
