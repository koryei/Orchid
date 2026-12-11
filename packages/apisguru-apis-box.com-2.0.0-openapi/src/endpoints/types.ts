/** OpenAPI operation table shared by the SDK client and the MCP server. */

/** One OpenAPI operation: HTTP method, spec path key, and operation identifier. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Every HTTP method an OpenAPI path item can define. */
export const HTTP_METHODS: readonly string[] = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];

/** Path parameter names declared by `{name}` placeholders, in first-seen order. */
export function pathParameters(path: string): readonly string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** Deterministic operation id derived from method and path. */
export function endpointOperationId(method: string, path: string): string {
  const slug = path
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
  return `${method.toLowerCase()}_${slug}`;
}

/** The spec path without its `#variation` fragment, which is not part of the URL. */
export function requestPath(path: string): string {
  const hash = path.indexOf("#");
  return hash < 0 ? path : path.slice(0, hash);
}

/** Build the endpoint table from a list of spec path keys. */
export function toEndpoints(paths: readonly string[]): readonly EndpointSpec[] {
  const rows: EndpointSpec[] = [];
  for (const path of paths) {
    for (const method of HTTP_METHODS) {
      rows.push({ method, path, operationId: endpointOperationId(method, path) });
    }
  }
  return rows;
}
