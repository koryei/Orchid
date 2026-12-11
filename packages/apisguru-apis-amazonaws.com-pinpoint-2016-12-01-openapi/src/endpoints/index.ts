import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import { PART_3 } from "./part-3";
import type { EndpointRow } from "./rows";

export { pathParamNames, type EndpointRow } from "./rows";

/**
 * Every operation of the OpenAPI document as `[method, path, operationId]`
 * rows. The SDK manifest and the MCP tool catalogue are both derived from it.
 */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [...PART_1, ...PART_2, ...PART_3];
