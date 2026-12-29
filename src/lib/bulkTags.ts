/** More individual rows than this make the table hard to use; a group row holds any number of tags. */
export const MAX_INDIVIDUAL_ROWS = 500;

/** Rows for the "Bulk +N" dialog: one group row, or a numbered row per tag. */
export function buildBulkRows<T>(
  params: { count: number; prefix: string; asGroup?: boolean },
  make: (row: { name: string; count: number }) => T
): T[] {
  if (params.asGroup !== false) {
    return [make({ name: params.prefix.replace(/[_\s-]+$/, '') || params.prefix, count: params.count })];
  }
  return Array.from({ length: Math.min(params.count, MAX_INDIVIDUAL_ROWS) }, (_, index) =>
    make({ name: `${params.prefix}${index + 1}`, count: 1 })
  );
}
