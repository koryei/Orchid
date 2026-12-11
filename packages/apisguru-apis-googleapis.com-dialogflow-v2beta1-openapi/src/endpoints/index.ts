import { ENDPOINTS_PART_1 } from "./part-1";
import { ENDPOINTS_PART_2 } from "./part-2";
import type { EndpointTuple } from "./types";

/** Every OpenAPI operation of the Dialogflow v2beta1 document, in spec order. */
export const ENDPOINT_TABLE: readonly EndpointTuple[] = [...ENDPOINTS_PART_1, ...ENDPOINTS_PART_2];

export { pathParamNames, type EndpointTuple } from "./types";
