import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import { PART_3 } from "./part-3";

/**
 * Flat, compact endpoint table of the Sinao API OpenAPI document.
 *
 * Each entry is `"METHOD[,METHOD...] /path"`, so one row covers every method
 * sharing a path. `src/client.ts` expands it into `SDK_ENDPOINTS` and
 * `src/mcp.ts` expands it into `MCP_TOOLS`.
 */
export const ENDPOINT_ROWS: readonly string[] = [...PART_1, ...PART_2, ...PART_3];
