import { ENDPOINTS_PART_1 } from "./part-1";
import { ENDPOINTS_PART_2 } from "./part-2";
import type { EndpointRow } from "./types";

/** Every operation of the KumpeApps OpenAPI document, split over table files. */
export const ENDPOINT_TABLE: readonly EndpointRow[] = [...ENDPOINTS_PART_1, ...ENDPOINTS_PART_2];

export type { EndpointRow, Method, ParamSpec, ParamType } from "./types";
export { encodeParams, parseParams } from "./types";
