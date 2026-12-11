/**
 * Single source of truth for the Increase API surface.
 *
 * Each row is one OpenAPI operation encoded as `"METHOD /path"`. The operation
 * id is derived from the row, so the SDK manifest, the client dispatcher and the
 * MCP tool registry all come from this one table and never drift apart.
 */
import { PART1 } from "./p1.js";
import { PART2 } from "./p2.js";
import { PART3 } from "./p3.js";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** One decoded operation. */
export interface Row {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export const ROWS: readonly string[] = [...PART1, ...PART2, ...PART3];

const PATH_PARAM = /\{([^}]+)\}/g;

/** `GET /accounts/{account_id}` -> `getAccountsAccountId`. */
export function operationId(method: string, path: string): string {
  const words = `${method} ${path.replace(PATH_PARAM, " $1 ")}`
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 0);
  return words.map((word, index) => (index === 0 ? word : word.charAt(0).toUpperCase() + word.slice(1))).join("");
}

export function decode(row: string): Row {
  const space = row.indexOf(" ");
  const method = row.slice(0, space) as HttpMethod;
  const path = row.slice(space + 1);
  return { method, path, operationId: operationId(method, path) };
}

export const TABLE: readonly Row[] = ROWS.map(decode);

/** `{account_id}` template keys of a path, in template order. */
export function paramKeys(path: string): string[] {
  return Array.from(path.matchAll(PATH_PARAM), (match) => match[1] as string);
}
