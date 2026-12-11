/**
 * Derived indexes over the static operation table.
 */
import { OPERATION_ROWS, type OperationRow } from "./operations";

/** Operations grouped by their first path segment (the service area). */
export function operationsByArea(): Map<string, OperationRow[]> {
  const groups = new Map<string, OperationRow[]>();
  for (const row of OPERATION_ROWS) {
    const segment = row[2].split("/")[1] ?? "";
    const bucket = groups.get(segment);
    if (bucket === undefined) groups.set(segment, [row]);
    else bucket.push(row);
  }
  return groups;
}

/** HTTP methods used by this API, with how many operations use each. */
export function methodCounts(): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const row of OPERATION_ROWS) {
    counts[row[1]] = (counts[row[1]] ?? 0) + 1;
  }
  return counts;
}
