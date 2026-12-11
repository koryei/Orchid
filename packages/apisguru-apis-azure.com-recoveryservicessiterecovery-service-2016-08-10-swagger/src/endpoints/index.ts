/**
 * Endpoint catalog entry point.
 *
 * The Azure Site Recovery specification is large, so every operation is one
 * short row `[METHOD, path suffix, operationId]` split across several files.
 * `ROWS` is the single flat table the SDK and the MCP server are built from.
 */

import type { Row } from "./base";
import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";

export * from "./base";

/** Every operation of the OpenAPI document, in specification order. */
export const ROWS: readonly Row[] = [...PART_1, ...PART_2];
