import type { EndpointRow } from "../types.js";
import { EPISODES_1 } from "./part-1.js";
import { EPISODES_2 } from "./part-2.js";

/** Every TaskRouter operation declared by the OpenAPI document. */
export const ENDPOINTS: readonly EndpointRow[] = [...EPISODES_1, ...EPISODES_2];
