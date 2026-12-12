import type { Row } from "./rows";
import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";

/** Every OpenAPI operation of the Security Center document, as a table. */
export const ROWS: readonly Row[] = [...PART_1, ...PART_2];
