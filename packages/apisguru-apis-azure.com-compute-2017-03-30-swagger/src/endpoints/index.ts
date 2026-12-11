import { ENDPOINTS_PART_1, type EndpointRow } from "./part-1";
import { ENDPOINTS_PART_2 } from "./part-2";

/**
 * Every operation of the Compute Management OpenAPI document, split over
 * small table files so the generated surface stays auditable.
 */
export const ENDPOINT_TABLE: readonly EndpointRow[] = [...ENDPOINTS_PART_1, ...ENDPOINTS_PART_2];

/** Path parameter names of a templated path, in declaration order. */
export function pathParams(path: string): string[] {
  return [...path.matchAll(/\{([^{}]+)\}/g)].map((match) => match[1] ?? "").filter((name) => name.length > 0);
}

export type { EndpointRow };
