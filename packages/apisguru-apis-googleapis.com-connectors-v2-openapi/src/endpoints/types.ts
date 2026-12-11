/**
 * Shared types and helpers for the table-driven endpoint catalogue.
 *
 * A row is a compact tuple so that the whole OpenAPI surface stays small
 * enough for the gzipped bundle budget:
 *
 * `[METHOD, path, operationId, hasRequestBody?]`
 */
export type Row = readonly [m: string, p: string, o: string, b?: 1];

/** One expanded OpenAPI operation. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly hasBody: boolean;
}

/** Path template parameters of a path, e.g. `/v2/{name}` -> `["name"]`. */
export function pathParams(path: string): readonly string[] {
  const names: string[] = [];
  const matcher = /\{([^}]+)\}/g;
  let match = matcher.exec(path);
  while (match !== null) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
    match = matcher.exec(path);
  }
  return names;
}

/** Expand compact rows into full endpoint specs. */
export function expand(rows: readonly Row[]): readonly EndpointSpec[] {
  return rows.map((row) => ({
    method: row[0],
    path: row[1],
    operationId: row[2],
    hasBody: row[3] === 1,
  }));
}

/** Stable snake_case tool name for an operation id. */
export function toolName(spec: EndpointSpec): string {
  return spec.operationId.replace(/\./g, "_");
}

/** Human readable description for an operation. */
export function describe(spec: EndpointSpec): string {
  return `${spec.method} ${spec.path} (${spec.operationId})`;
}
