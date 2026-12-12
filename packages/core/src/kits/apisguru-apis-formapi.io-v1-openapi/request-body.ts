/**
 * Narrowing helper for MCP tool rows.
 *
 * Tool input has already passed the strict Zod schema of its row, so the
 * remaining object (or one of its fields) is a JSON request body by
 * construction; this helper makes that fact explicit to the type checker.
 */
import type { RequestBody } from "./models";

/** Treat an already-validated tool input fragment as a request body. */
export function asRequestBody(value: unknown): RequestBody | undefined {
  if (value === undefined) {
    return undefined;
  }
  return value as RequestBody;
}
