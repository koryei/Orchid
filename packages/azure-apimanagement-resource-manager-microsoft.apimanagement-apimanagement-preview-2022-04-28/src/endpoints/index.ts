import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import type { Row } from "./rows";

export const ALL_ROWS: Row[] = [...PART_1, ...PART_2];

export { BASE_PATH, fullPath } from "./rows";
export type { Row } from "./rows";
