import { ENDPOINTS_PART_1 } from "./part-1";
import { ENDPOINTS_PART_2 } from "./part-2";
import type { EndpointRow } from "./types";

/** Every operation of the Account and Transaction API, in spec order. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [...ENDPOINTS_PART_1, ...ENDPOINTS_PART_2];

export { pathParams } from "./types";
export type { EndpointRow } from "./types";
