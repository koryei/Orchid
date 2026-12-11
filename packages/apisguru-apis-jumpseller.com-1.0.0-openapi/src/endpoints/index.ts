import { ENDPOINTS_PART_1 } from "./part-1";
import { ENDPOINTS_PART_2 } from "./part-2";
import type { EndpointRow } from "./types";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Path parameter names of a path template, e.g. `/products/{id}.json` -> `["id"]`. */
export function pathParams(path: string): readonly string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^{}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) names.push(name);
  }
  return names;
}

function pascal(segment: string): string {
  const cleaned = segment.replace(/[^A-Za-z0-9]/g, "_");
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

/** Deterministic operation id derived from the method and path template. */
export function operationIdFor(method: string, path: string): string {
  const segments = path
    .replace(/\.json$/, "")
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => segment.replace(/[{}]/g, ""));
  const head = segments[0] ?? "root";
  const tail = segments.slice(1);
  return `${method.toLowerCase()}${pascal(head)}${tail.map(pascal).join("")}`;
}

/** Raw endpoint rows: 100% of the operations of the OpenAPI document. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [...ENDPOINTS_PART_1, ...ENDPOINTS_PART_2];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map(([method, path]) => ({
  method,
  path,
  operationId: operationIdFor(method, path),
}));
