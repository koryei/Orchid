/** Naming helpers shared by the SDK client and the MCP kit (zod-free). */

/** One OpenAPI operation as exposed by the SDK client and MCP server. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** `operationId` to `camelCase`, the SDK method name. */
export function camel(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}

/** `operationId` to `snake_case`, the MCP tool name. */
export function snake(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** Names of the `{Path}` parameters of one OpenAPI path template. */
export function pathParams(path: string): readonly string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}
