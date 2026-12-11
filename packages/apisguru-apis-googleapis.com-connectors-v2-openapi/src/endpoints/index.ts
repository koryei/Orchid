import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import { expand, type EndpointSpec, type Row } from "./types";

/** Every table row, in document order. */
export const ROWS: readonly Row[] = [...PART_1, ...PART_2];

/** Every operation of the OpenAPI document, expanded from {@link ROWS}. */
export const ENDPOINTS: readonly EndpointSpec[] = expand(ROWS);

export { describe, expand, pathParams, toolName } from "./types";
export type { EndpointSpec, Row } from "./types";
