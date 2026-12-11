/**
 * One OpenAPI operation as a compact table row.
 *
 * `hasBody` records whether the operation declares a request body, so the MCP
 * tool schema can accept a `body` field exactly where the spec allows one.
 */
export type EndpointRow = readonly [method: string, path: string, operationId: string, hasBody: boolean];

/** Extracts the `{name}` path parameter names of a templated path, in order. */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}
