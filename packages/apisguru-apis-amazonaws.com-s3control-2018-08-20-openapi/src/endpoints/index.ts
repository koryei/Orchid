import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import { PART_3 } from "./part-3";

/**
 * Every (method, path, operationId) row defined by the S3 Control OpenAPI document.
 * Paths keep the document's `#subresource` suffix, which the client splits off.
 */
export const ENDPOINT_ROWS = [...PART_1, ...PART_2, ...PART_3] as const;

export { PART_1, PART_2, PART_3 };
