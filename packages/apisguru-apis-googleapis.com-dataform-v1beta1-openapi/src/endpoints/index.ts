import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import type { EndpointRow } from "./types";

/** Every OpenAPI operation of the Dataform v1beta1 document, in spec order. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [...PART_1, ...PART_2];

export { PART_1, PART_2 };
export { fillPath, pathParams, toSpec } from "./types";
export type { EndpointRow, EndpointSpec, PathParam } from "./types";
