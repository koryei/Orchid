import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import type { Row } from "./row";

/** Every OpenAPI operation of the Display & Video 360 v1 specification. */
export const PARTS: Row[][] = [PART_1, PART_2];

export const ENDPOINTS: Row[] = PARTS.flat();
