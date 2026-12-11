/** Parsing of the compact endpoint table rows into `EndpointSpec` records. */
import type { EndpointSpec } from "./client";

/**
 * Parse `path|METHOD:operationId,METHOD:operationId` rows.
 *
 * Rows are merged across table parts, so an operationId that appears twice is
 * kept only once (first occurrence wins).
 */
export function parseRows(rows: readonly string[]): EndpointSpec[] {
  const specs: EndpointSpec[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const split = row.indexOf("|");
    const path = row.slice(0, split);
    for (const op of row.slice(split + 1).split(",")) {
      const colon = op.indexOf(":");
      const operationId = op.slice(colon + 1);
      if (seen.has(operationId)) {
        continue;
      }
      seen.add(operationId);
      specs.push({ method: op.slice(0, colon), path, operationId });
    }
  }
  return specs;
}
