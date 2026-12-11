import { ENDPOINTS_PART_1 } from "./part-1";
import { ENDPOINTS_PART_2 } from "./part-2";
import { ENDPOINTS_PART_3 } from "./part-3";
import type { EndpointRow, EndpointTuple } from "./types";

/**
 * Resource root shared by every operation of the workspace OpenAPI document.
 * Each table row only stores the path suffix below this prefix.
 */
export const WORKSPACE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ApiManagement/service/{serviceName}/workspaces";

/** Every OpenAPI operation, flattened from the compact per-domain tables. */
export const ENDPOINT_TABLE: readonly EndpointTuple[] = [
  ...ENDPOINTS_PART_1,
  ...ENDPOINTS_PART_2,
  ...ENDPOINTS_PART_3,
];

/** Expand a compact table row into a full endpoint descriptor. */
export function toEndpointRow(tuple: EndpointTuple): EndpointRow {
  return {
    method: tuple[0],
    path: WORKSPACE_PREFIX + tuple[1],
    operationId: tuple[2],
  };
}

/** Path template parameters of a path, in declaration order. */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  const template = path.split("?")[0] ?? path;
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** Query parameters encoded inside a table row's path template. */
export function queryParamNames(path: string): string[] {
  const queryAt = path.indexOf("?");
  if (queryAt < 0) {
    return [];
  }
  return path
    .slice(queryAt + 1)
    .split("&")
    .map((pair) => pair.split("=")[0] ?? "")
    .filter((name) => name.length > 0);
}
