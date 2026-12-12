/**
 * The complete operation table of the Azure Batch service.
 *
 * Rows are plain `"METHOD path operationId"` strings grouped in small files;
 * `SDK_ENDPOINTS` and every generated method are derived from them, so the
 * table is the single source of truth for OpenAPI endpoint parity.
 */
import type { EndpointSpec } from "@factory/core/batch-kit";
import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";

/** One row: method, path template, operation id. */
export type OperationRow = readonly [method: string, path: string, operationId: string];

const ROWS: readonly string[] = [...PART_1, ...PART_2];

/** Every operation of the service, parsed once. */
export const TABLE_ROWS: readonly OperationRow[] = ROWS.map((line) => {
  const [method = "", path = "", operationId = ""] = line.split(" ");
  return [method, path, operationId] as const;
});

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = TABLE_ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));
