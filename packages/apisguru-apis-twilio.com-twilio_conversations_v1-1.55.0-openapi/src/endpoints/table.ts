import type { EndpointRow } from "./row";
import { CONFIGURATION_ROWS } from "./part-1";
import { CONVERSATION_ROWS } from "./part-2";
import { ACCOUNT_ROWS } from "./part-3";
import { SERVICE_ROWS } from "./part-4";
import { SERVICE_CONVERSATION_ROWS } from "./part-5";
import { SERVICE_USER_ROWS } from "./part-6";

/** Every OpenAPI operation of the Twilio Conversations v1 document, as tuples. */
export const ENDPOINT_TABLE: readonly EndpointRow[] = [
  ...CONFIGURATION_ROWS,
  ...CONVERSATION_ROWS,
  ...ACCOUNT_ROWS,
  ...SERVICE_ROWS,
  ...SERVICE_CONVERSATION_ROWS,
  ...SERVICE_USER_ROWS,
];

/** Lookup of operationId -> row for O(1) addressing. */
export const ENDPOINTS_BY_ID: ReadonlyMap<string, EndpointRow> = new Map(
  ENDPOINT_TABLE.map((row) => [row[2], row] as const)
);
