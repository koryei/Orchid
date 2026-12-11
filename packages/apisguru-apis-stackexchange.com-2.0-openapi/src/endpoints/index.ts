import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";

export type { EndpointRow } from "./types";
export { pathParamNames } from "./types";

import type { EndpointRow } from "./types";

export const ENDPOINT_ROWS: readonly EndpointRow[] = [
  ...PART_1,
  ...PART_2,
];
