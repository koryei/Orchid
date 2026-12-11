import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import type { EndpointRow } from "./row";

/** Every OpenAPI operation of the redirection.io document, in spec order. */
export const ENDPOINTS: readonly EndpointRow[] = [...PART_1, ...PART_2];
