/**
 * Shared types for the Just Eat UK SDK and MCP server.
 *
 * The whole SDK is table-driven: every OpenAPI operation is one short row of
 * `[method, path]`, and both `SDK_ENDPOINTS` and `MCP_TOOLS` are derived from
 * that table with a loop.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Compact table row: HTTP method plus the OpenAPI path template. */
export type EndpointRow = readonly [method: string, path: string];

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Path parameters substituted into a `{placeholder}` of an endpoint path. */
export type PathParams = Record<string, string | number>;

/** Build the stable operation id used as the SDK method key and MCP tool name. */
export function toOperationId(method: string, path: string): string {
  const tail = path.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  return `${method.toLowerCase()}_${tail}`;
}

/** Extract the ordered `{placeholder}` names of a path template. */
export function pathParameterNames(path: string): string[] {
  const names: string[] = [];
  for (const segment of path.split("/")) {
    if (segment.length > 2 && segment.startsWith("{") && segment.endsWith("}")) {
      names.push(segment.slice(1, -1));
    }
  }
  return names;
}
