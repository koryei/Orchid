/** One OpenAPI operation: `[method, path, operationId]`. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** Path template parameters of an operation path, e.g. `/users/{id}` -> `["id"]`. */
export function pathParams(path: string): string[] {
  const found: string[] = [];
  for (const segment of path.split("/")) {
    if (segment.startsWith("{") && segment.endsWith("}") && segment.length > 2) {
      found.push(segment.slice(1, -1));
    }
  }
  return found;
}

/** Stable snake_case tool name derived from method, path and operationId. */
export function toolName(row: EndpointRow): string {
  const [method, path, operationId] = row;
  const base = operationId
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase()
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");
  const pathKey = path.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "");
  return `${method.toLowerCase()}_${base || pathKey}`;
}

/** Human readable description of an operation. */
export function describe(row: EndpointRow): string {
  const [method, path, operationId] = row;
  const params = pathParams(path);
  const suffix = params.length > 0 ? ` Path parameters: ${params.join(", ")}.` : "";
  return `${method} ${path} (${operationId}).${suffix}`;
}
