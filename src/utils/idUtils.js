/**
 * Generates the next sequential ID (e.g. "TRP-8493") based on the highest
 * numeric suffix currently in `items`, preventing duplicates after deletions.
 */
export function getNextPrefixedId(items, prefix, minStart) {
  const maxNum = items.reduce((max, item) => {
    const match = String(item.id || '').match(/(\d+)$/);
    const num = match ? Number(match[1]) : 0;
    return Number.isFinite(num) && num > max ? num : max;
  }, minStart - 1);

  return `${prefix}-${maxNum + 1}`;
}
