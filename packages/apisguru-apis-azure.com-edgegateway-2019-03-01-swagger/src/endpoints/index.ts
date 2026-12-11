import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";

/** One OpenAPI operation: `[method, path, operationId]`. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** Every operation of the DataBoxEdge 2019-03-01 OpenAPI document. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [...PART_1, ...PART_2];

/** Path parameter names of a path template, in declaration order. */
export function pathParamNames(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}
