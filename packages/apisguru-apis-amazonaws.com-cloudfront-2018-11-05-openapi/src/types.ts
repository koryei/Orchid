/**
 * Small helper types shared by the SDK and the MCP server.
 */

/** One (method, path) pair as declared by the OpenAPI document. */
export interface RouteKey {
  readonly method: string;
  readonly path: string;
}

/** Builds the stable `METHOD path` key used to match SDK and MCP entries. */
export function routeKey(route: RouteKey): string {
  return `${route.method.toUpperCase()} ${route.path}`;
}
