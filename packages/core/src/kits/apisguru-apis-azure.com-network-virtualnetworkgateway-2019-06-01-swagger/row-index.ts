/** O(1) lookup of endpoint table rows by operation id. */
import { GATEWAY_ROWS, type GatewayRow } from "./endpoints";

/** Row index by operation id, built once at module load. */
const ROW_BY_ID: ReadonlyMap<string, GatewayRow> = new Map(GATEWAY_ROWS.map((row) => [row[2], row]));

/** Finds the table row of an operation id. */
export function gatewayRow(operationId: string): GatewayRow {
  const row = ROW_BY_ID.get(operationId);
  if (!row) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return row;
}
