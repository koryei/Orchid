import type { EndpointRow } from "./types";
import { rowsPart1 } from "./part-1";
import { rowsPart2 } from "./part-2";
import { rowsPart3 } from "./part-3";
import { rowsPart4 } from "./part-4";
import { rowsPart5 } from "./part-5";
import { rowsPart6 } from "./part-6";

/** Every OpenAPI path of the Clever-Cloud API v2 document, in document order. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [
  ...rowsPart1,
  ...rowsPart2,
  ...rowsPart3,
  ...rowsPart4,
  ...rowsPart5,
  ...rowsPart6,
];
