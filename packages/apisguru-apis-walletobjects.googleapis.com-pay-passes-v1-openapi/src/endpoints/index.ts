import type { EndpointRow } from "./types";
import { part1 } from "./part-1";
import { part2 } from "./part-2";
import { part3 } from "./part-3";

export type { EndpointRow };

export const ENDPOINTS: EndpointRow[] = [...part1, ...part2, ...part3];
