import { ENDPOINT_ROWS_1 } from "./part-1";
import { ENDPOINT_ROWS_2 } from "./part-2";
import { ENDPOINT_ROWS_3 } from "./part-3";
import type { EndpointRow, EndpointSpec } from "./types";

/** Every table row of the OpenAPI document. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [...ENDPOINT_ROWS_1, ...ENDPOINT_ROWS_2, ...ENDPOINT_ROWS_3];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Path parameter names of one endpoint path, in declaration order. */
export function pathParams(path: string): readonly string[] {
  const names: string[] = [];
  for (const segment of path.split("/")) {
    if (segment.startsWith("{") && segment.endsWith("}")) {
      names.push(segment.slice(1, -1));
    }
  }
  return names;
}

/** Find the table row for a `METHOD path` pair. */
export function findEndpoint(method: string, path: string): EndpointSpec | undefined {
  const upper = method.toUpperCase();
  return SDK_ENDPOINTS.find((endpoint) => endpoint.method === upper && endpoint.path === path);
}

export type { EndpointRow, EndpointSpec };
