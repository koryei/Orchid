import { ENDPOINT_ROWS_1 } from "./part-1";
import { ENDPOINT_ROWS_2 } from "./part-2";
import type { EndpointRow } from "./types";

/** Complete Content API for Shopping operation table (100% of the OpenAPI paths). */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [...ENDPOINT_ROWS_1, ...ENDPOINT_ROWS_2];

export { fillPath, pathParamNames, endpointKey } from "./types";
export type { EndpointRow } from "./types";
