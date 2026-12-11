/**
 * Shared types for the Conjur endpoint table.
 *
 * Every OpenAPI operation of `apisguru-apis-conjur.local-5.3.0-openapi` is
 * described by one short row so that the SDK client and the MCP server can be
 * generated from a single source of truth instead of hand-written methods.
 */

/** One OpenAPI operation: `[method, path, operationId, summary]`. */
export type EndpointRow = readonly [
  method: string,
  path: string,
  operationId: string,
  summary: string,
];

/** A path template split into literal text and `{parameter}` placeholders. */
export interface PathParameter {
  readonly name: string;
}

/** Names of the `{...}` placeholders of a path template, in order. */
export function pathParameters(path: string): PathParameter[] {
  const found: PathParameter[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      found.push({ name });
    }
  }
  return found;
}

/** Replace every `{name}` placeholder using `values`, URL-encoding each value. */
export function fillPath(path: string, values: Readonly<Record<string, string>>): string {
  return path.replace(/\{([^}]+)\}/g, (_whole, name: string) => {
    const value = values[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter "${name}"`);
    }
    return encodeURIComponent(value);
  });
}
