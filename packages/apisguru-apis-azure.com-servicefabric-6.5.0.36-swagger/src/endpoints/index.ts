import type { EndpointRow } from "./types";
import { rows as part1 } from "./part-1";
import { rows as part2 } from "./part-2";
import { rows as part3 } from "./part-3";
import { rows as part4 } from "./part-4";

export type { EndpointRow } from "./types";

export const rows: EndpointRow[] = [...part1, ...part2, ...part3, ...part4];
