/**
 * Compact, table-driven description of the KumpeApps OpenAPI operations.
 *
 * Every operation of `specs/valid/apisguru-apis-kumpeapps.com-5.0.0-openapi.json`
 * is one short row: HTTP method, path, operationId and the query parameters
 * encoded as `name:type[!]` (the `!` marks the parameter as required).
 */

/** HTTP methods used by the KumpeApps API. */
export type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Scalar query parameter types (`s` string, `i` integer, `n` number, `b` boolean). */
export type ParamType = "s" | "i" | "n" | "b";

/** One decoded query parameter of an operation. */
export interface ParamSpec {
  readonly name: string;
  readonly type: ParamType;
  readonly required: boolean;
}

/** One OpenAPI operation, stored as a compact row. */
export interface EndpointRow {
  readonly m: Method;
  readonly p: string;
  readonly o: string;
  readonly q: string;
}

/** Decode a `name:type[!]` parameter string into structured specs. */
export function parseParams(q: string): ParamSpec[] {
  if (q.length === 0) {
    return [];
  }
  return q.split(",").map((entry) => {
    const required = entry.endsWith("!");
    const raw = required ? entry.slice(0, -1) : entry;
    const sep = raw.indexOf(":");
    const name = sep < 0 ? raw : raw.slice(0, sep);
    const type = (sep < 0 ? "s" : raw.slice(sep + 1)) as ParamType;
    return { name, type, required };
  });
}

/** Encode parameter specs back into the compact string form. */
export function encodeParams(params: readonly ParamSpec[]): string {
  return params
    .map((param) => `${param.name}:${param.type}${param.required ? "!" : ""}`)
    .join(",");
}
