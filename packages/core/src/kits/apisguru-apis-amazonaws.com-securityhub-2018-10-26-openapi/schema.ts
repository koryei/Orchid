/**
 * Schema helpers for the generated MCP tool surface.
 */
import { z } from "zod";
import { OPERATIONS, type OperationId } from "./operations";

/** Map of field name to Zod schema. */
export type Shape = Record<string, z.ZodTypeAny>;

/** True when the operation row declares a query-string argument (map or list). */
export function hasQuery(operationId: OperationId): boolean {
  const row = OPERATIONS[operationId] as readonly [string, string, string?];
  const kinds = row[2] ?? "";
  return kinds.includes("Q") || kinds.includes("T");
}
