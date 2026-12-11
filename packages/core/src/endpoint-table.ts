import type { EndpointSpec } from "./index";

/**
 * One row of a generated endpoint table. The operation id may be omitted when
 * it follows the OpenAPI default `${method}_${path}`.
 */
export type EndpointRow = readonly [method: string, path: string, operationId?: string];

/** Default operation id used by the OpenAPI document when none is declared. */
export function defaultOperationId(method: string, path: string): string {
  return `${method.toLowerCase()}_${path}`;
}

/** Expands compact rows into the full endpoint manifest. */
export function defineEndpoints(rows: readonly EndpointRow[]): readonly EndpointSpec[] {
  return rows.map(([method, path, operationId]) => ({
    method,
    path,
    operationId: operationId ?? defaultOperationId(method, path),
  }));
}

/** Indexes a manifest by operation id for O(1) dispatch. */
export function indexEndpoints(
  endpoints: readonly EndpointSpec[]
): ReadonlyMap<string, EndpointSpec> {
  return new Map(endpoints.map((endpoint) => [endpoint.operationId, endpoint]));
}

/** Unique `{placeholder}` names of a path template, in declaration order. */
export function pathParamNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** `getRepository` becomes `get_repository`, the MCP tool naming convention. */
export function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** `getRepository` becomes `Get repository`, used in tool descriptions. */
export function humanize(operationId: string): string {
  const spaced = operationId.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}
