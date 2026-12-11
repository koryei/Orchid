import { PART_1 } from "./endpoints/part-1.js";
import { PART_2 } from "./endpoints/part-2.js";

/** A single OpenAPI operation: HTTP method, raw path template, operationId. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

export const ENDPOINTS: readonly EndpointRow[] = [...PART_1, ...PART_2];

/** Names of the `{param}` placeholders inside a path template, in order. */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^{}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) names.push(name);
  }
  return names;
}

export function findEndpoint(operationId: string): EndpointRow | undefined {
  return ENDPOINTS.find((row) => row[2] === operationId);
}
