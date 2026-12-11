import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import type { EndpointRow } from "./types";

export type { EndpointRow, HttpMethod } from "./types";

/** Every operation of the Azure VirtualWAN OpenAPI document, in spec order. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [...PART_1, ...PART_2];

/** Path parameter names (`{name}` tokens) appearing in a path template. */
export function pathParamNames(pathTemplate: string): readonly string[] {
  const names: string[] = [];
  for (const match of pathTemplate.matchAll(/\{([^{}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** Find one operation row by its OpenAPI `operationId`. */
export function findEndpoint(operationId: string): EndpointRow | undefined {
  return ENDPOINT_ROWS.find((row) => row[2] === operationId);
}
