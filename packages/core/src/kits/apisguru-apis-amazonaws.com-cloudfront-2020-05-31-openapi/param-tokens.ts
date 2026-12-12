/**
 * Compact parameter notation of the CloudFront endpoint table.
 *
 * A row carries its path template (whose `{Name}` placeholders are always
 * required path parameters) plus a whitespace separated list of extra
 * parameters: `Name:q` query, `Name:h` header, `*` suffix meaning required.
 */
import type { ParamSpec } from "./types";

/** Paging fields accepted by most list operations. */
export const MARKER = "Marker:q MaxItems:q";

/** Optional precondition header of update and delete operations. */
export const IF_MATCH = "If-Match:h";

/** One row: method, path template, operation id, extra params, body flag. */
export type OperationRow = readonly [
  method: string,
  path: string,
  operationId: string,
  extras?: string,
  hasBody?: boolean,
];

const PATH_PLACEHOLDER = /\{([A-Za-z0-9_]+)\}/g;

/** Names of the `{Placeholder}` segments of a path, ignoring any fragment. */
export function pathParamNames(path: string): readonly string[] {
  const head = path.split("#")[0] ?? path;
  const names: string[] = [];
  for (const match of head.matchAll(PATH_PLACEHOLDER)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) names.push(name);
  }
  return names;
}

/** Declared parameters of a row: path placeholders first, then extras. */
export function parseParams(path: string, extras = ""): readonly ParamSpec[] {
  const params: ParamSpec[] = pathParamNames(path).map((name) => ({
    name,
    in: "path",
    required: true,
  }));
  for (const token of extras.split(/\s+/)) {
    if (token.length === 0) continue;
    const [name, kind] = token.split(":");
    if (name === undefined || kind === undefined || name.length === 0) {
      throw new Error(`bad parameter token: ${token}`);
    }
    const where = kind.charAt(0);
    if (where !== "q" && where !== "h") {
      throw new Error(`bad parameter location: ${token}`);
    }
    params.push({ name, in: where === "q" ? "query" : "header", required: kind.endsWith("*") });
  }
  return params;
}
