/**
 * Generic helpers over a table-driven endpoint manifest.
 *
 * A package describes each OpenAPI operation as one short row; these helpers
 * turn that table into the public `EndpointSpec` manifest so the SDK never
 * repeats the method and path of an operation in two places.
 */
import type { EndpointSpec } from "./types";

/** One endpoint table row of a generated SDK. */
export type Route = readonly [
  name: string,
  method: string,
  path: string,
  param: string,
  operationId: string,
  hasBody: boolean,
];

/** Projects a route table onto the public endpoint manifest. */
export function toEndpointSpecs(routes: readonly Route[]): readonly EndpointSpec[] {
  return routes.map(([, method, path, , operationId]) => ({ method, path, operationId }));
}

/** Every `{placeholder}` name of a path template, in declaration order. */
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

/** `listTargets` becomes the MCP tool name `list_targets`. */
export function toolName(methodName: string): string {
  return methodName.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}
