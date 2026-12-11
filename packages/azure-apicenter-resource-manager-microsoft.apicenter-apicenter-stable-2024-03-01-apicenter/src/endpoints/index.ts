import type { EndpointRow } from "./types";
import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import { PART_3 } from "./part-3";

export type { EndpointRow } from "./types";
export { hasBody, hasFilter } from "./types";

/** Every OpenAPI operation of the Azure API Center 2024-03-01 specification. */
export const ENDPOINT_ROWS: EndpointRow[] = [...PART_1, ...PART_2, ...PART_3];

/** Path parameter names of a path template, in order of appearance. */
export const pathParams = (path: string): string[] =>
  Array.from(path.matchAll(/\{([^}]+)\}/g), (m) => m[1] ?? "").filter((name) => name.length > 0);
