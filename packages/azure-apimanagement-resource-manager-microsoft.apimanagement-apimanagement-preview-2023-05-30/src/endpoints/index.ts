import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";

/** One OpenAPI operation: `[METHOD, path, operationId]`. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** 100% of the operations declared by the OpenAPI document, in spec order. */
export const ENDPOINT_TABLE: readonly EndpointRow[] = [...PART_1, ...PART_2];
