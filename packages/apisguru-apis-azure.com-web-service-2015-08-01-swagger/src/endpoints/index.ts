import type { EndpointRow } from "./row";
import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import { PART_3 } from "./part-3";
import { PART_4 } from "./part-4";
import { PART_5 } from "./part-5";

/** Every operation of the OpenAPI document, in document order. */
export const ENDPOINT_TABLE: readonly EndpointRow[] = [
  ...PART_1,
  ...PART_2,
  ...PART_3,
  ...PART_4,
  ...PART_5,
];

export type { EndpointRow } from "./row";
export { fillPath, pathParams, toolName } from "./row";
