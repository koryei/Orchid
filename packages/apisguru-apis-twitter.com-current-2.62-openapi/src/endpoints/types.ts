/** HTTP methods used by the Twitter API v2 document. */
export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

/** One row of the endpoint table: everything needed to call an operation. */
export interface EndpointRow {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** Names of the `{placeholders}` inside a templated path, in order. */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && name.length > 0) names.push(name);
  }
  return names;
}
