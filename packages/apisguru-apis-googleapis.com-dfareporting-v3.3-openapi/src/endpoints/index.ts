import type { Row } from "../client.js";
import { PART_1 } from "./part-1.js";
import { PART_2 } from "./part-2.js";
import { PART_3 } from "./part-3.js";

/** Every (method, path, operationId) triple of the Campaign Manager 360 API. */
export const ALL_ROWS: readonly Row[] = [...PART_1, ...PART_2, ...PART_3];
