import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import { PART_3 } from "./part-3";
import { BASE_PATH, type EndpointSpec, type Row } from "./types";

/** Every operation of the OpenAPI document, in document order. */
export const ROWS: readonly Row[] = [...PART_1, ...PART_2, ...PART_3];

/** Path parameters declared by a path template, in declaration order. */
export function pathParamsOf(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((m) => m[1] as string);
}

/** Full path of a row: the shared ARM prefix plus the row suffix. */
export function fullPath(suffix: string): string {
  return `${BASE_PATH}${suffix}`;
}

/** The endpoint manifest exported by the SDK client. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, suffix, operationId]) => ({
  method,
  path: fullPath(suffix),
  operationId,
}));
