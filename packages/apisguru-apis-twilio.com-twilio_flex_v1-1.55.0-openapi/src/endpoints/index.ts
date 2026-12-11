import { ENDPOINTS_PART_1 } from "./part-1";
import { ENDPOINTS_PART_2 } from "./part-2";
import type { EndpointRow } from "./types";

/** 100% of the operations defined in the Twilio Flex v1 OpenAPI document. */
export const ENDPOINT_TABLE: readonly EndpointRow[] = [...ENDPOINTS_PART_1, ...ENDPOINTS_PART_2];

/** Path parameters (`{Name}`) of an OpenAPI path template, in order of appearance. */
export function pathParams(path: string): readonly string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter((name) => name.length > 0);
}

export type { EndpointRow };
