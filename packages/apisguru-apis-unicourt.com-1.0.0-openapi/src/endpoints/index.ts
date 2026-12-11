import { part1 } from "./part-1";
import { part2 } from "./part-2";
import { part3 } from "./part-3";
import { part4 } from "./part-4";
import { part5 } from "./part-5";
import { part6 } from "./part-6";
import type { EndpointRow } from "./types";

export type { EndpointRow };

export const endpointTable: readonly EndpointRow[] = [
  ...part1,
  ...part2,
  ...part3,
  ...part4,
  ...part5,
  ...part6,
];
