import type { EndpointRow } from "./types";
import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";

export type { EndpointRow } from "./types";
export { HTTP_METHODS, pathParamNames } from "./types";

/** Every OpenAPI operation of this API as `[method, path, operationId]` rows. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [
  ...PART_1,
  ...PART_2,
];
