/**
 * Route-table helpers shared by table-driven resource-provider SDKs: one
 * `"<METHOD> <path> <operationId>"` string per OpenAPI operation, expanded into
 * a typed manifest, a camelCase method map and `{placeholder}` filling.
 */
import { rpKitSanitizePathSegment } from "./rp-kit-hardening";

/** One OpenAPI operation exposed by a generated SDK. */
export interface RpKitEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Parses one `<METHOD> <path> <operationId>` route row. */
export function rpKitSplitRoute(route: string): RpKitEndpoint {
  const [method, path, operationId] = route.split(" ");
  return { method: method ?? "GET", path: path ?? "/", operationId: operationId ?? "" };
}

/** Expands every route row into the endpoint manifest. */
export function rpKitEndpoints(routes: readonly string[]): readonly RpKitEndpoint[] {
  return routes.map(rpKitSplitRoute);
}

/** Method name derived from an operation id (`Namespaces_Get` -> `namespacesGet`). */
export function rpKitMethodName(operationId: string): string {
  return operationId
    .split("_")
    .map((part, index) => (index === 0 ? part.charAt(0).toLowerCase() + part.slice(1) : part))
    .join("");
}

/** Indexes an endpoint manifest by camelCase method name. */
export function rpKitOperationMap(endpoints: readonly RpKitEndpoint[]): ReadonlyMap<string, RpKitEndpoint> {
  return new Map(endpoints.map((endpoint) => [rpKitMethodName(endpoint.operationId), endpoint]));
}

/** Fills `{name}` placeholders with hardened, URL-encoded path values. */
export function rpKitFillPath(path: string, params: Record<string, unknown>): string {
  return path.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = params[key];
    return rpKitSanitizePathSegment(typeof value === "string" ? value : "", key);
  });
}
