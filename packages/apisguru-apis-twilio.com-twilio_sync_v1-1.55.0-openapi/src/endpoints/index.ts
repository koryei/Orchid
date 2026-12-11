import type { EndpointRow } from "./types";
import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";

/** Every operation of the Twilio Sync OpenAPI document, in spec order. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [...PART_1, ...PART_2];
