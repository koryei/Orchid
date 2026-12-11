/**
 * One OpenAPI operation as a compact table row.
 *
 * The row carries only runtime data: the operationId, the HTTP method and the
 * path template. Path parameters are read from the template's `{...}`
 * placeholders and required query parameters from its `#fragment`, so a row
 * never repeats information the template already holds.
 */
import type { FieldMap } from "../transport";

/** One OpenAPI operation. */
export interface Row {
  /** operationId, also the MCP tool name. */
  readonly n: string;
  /** HTTP method. */
  readonly m: string;
  /** Path template; a `#` fragment lists required query parameters. */
  readonly p: string;
  /** Query parameter names that the fragment does not already name. */
  readonly q?: readonly string[];
}

/** Path parameter names of a template, in template order. */
export function pathNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

/** Query parameter names: the row's own list plus the fragment keys. */
export function queryNames(row: Row): string[] {
  const hashAt = row.p.indexOf("#");
  const names: string[] = [...(row.q ?? [])];
  if (hashAt >= 0) {
    for (const key of row.p.slice(hashAt + 1).split("&")) {
      if (key.length > 0) {
        names.push(key);
      }
    }
  }
  return names;
}

/** Route map the transport uses to split one flat input object. */
export function fields(row: Row): FieldMap {
  return { p: pathNames(row.p), q: queryNames(row) };
}

/** camelCase method name derived from an operationId. */
export function methodName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}
