/**
 * Table-driven operation surface for the Google Play EMM SDK. Each endpoint is
 * one short row (`METHOD path operationId`), so the SDK manifest, the MCP tool
 * catalogue and the Zod schemas are all derived by a loop.
 */

/** One OpenAPI operation exposed by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Parses one row string such as `"GET /androidenterprise/v1/enterprises list"`. */
export function parseEndpointRow(line: string): EndpointSpec {
  const parts = line.trim().split(/\s+/);
  const method = parts[0] ?? "";
  const path = parts[1] ?? "";
  const operationId = parts[2] ?? "";
  if (method.length === 0 || path.length === 0 || operationId.length === 0) {
    throw new Error(`Malformed endpoint row: ${line}`);
  }
  return { method, path, operationId };
}

/** Parses every row of a table. */
export function parseEndpointRows(lines: readonly string[]): EndpointSpec[] {
  return lines.filter((line) => line.trim().length > 0).map(parseEndpointRow);
}

/** Path parameter names of a template, in template order. */
export function pathParamNames(path: string): readonly string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^{}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

/** MCP tool name derived from an operationId. */
export function toolName(operationId: string): string {
  const normalized = operationId.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  return normalized.length > 0 ? normalized.toLowerCase() : "operation";
}

/** camelCase SDK method name derived from a dotted operationId. */
export function methodName(operationId: string): string {
  const parts = operationId.split(/[^A-Za-z0-9]+/).filter((part) => part.length > 0);
  const head = parts[0] ?? "operation";
  let out = head.charAt(0).toLowerCase() + head.slice(1);
  for (const part of parts.slice(1)) {
    out += part.charAt(0).toUpperCase() + part.slice(1);
  }
  return out;
}

/** Indexes endpoints by `METHOD path`, so a client can dispatch by key. */
export function indexEndpoints(endpoints: readonly EndpointSpec[]): Map<string, EndpointSpec> {
  const byKey = new Map<string, EndpointSpec>();
  for (const endpoint of endpoints) {
    byKey.set(`${endpoint.method} ${endpoint.path}`, endpoint);
  }
  return byKey;
}
