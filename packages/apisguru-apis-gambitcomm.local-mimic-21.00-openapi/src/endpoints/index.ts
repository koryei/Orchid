import type { EndpointRow } from "./row";
import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import { PART_3 } from "./part-3";
import { PART_4 } from "./part-4";
import { PART_5 } from "./part-5";
import { PART_6 } from "./part-6";
import { PART_7 } from "./part-7";

/** Every operation of the MIMIC REST API, assembled from the split tables. */
export const ENDPOINT_TABLE: readonly EndpointRow[] = [
  ...PART_1,
  ...PART_2,
  ...PART_3,
  ...PART_4,
  ...PART_5,
  ...PART_6,
  ...PART_7,
];

/** Path parameter names of a template such as `/mimic/agent/{agentNum}/start`. */
export function pathParams(path: string): readonly string[] {
  const out: string[] = [];
  for (const segment of path.split("/")) {
    if (segment.startsWith("{") && segment.endsWith("}") && segment.length > 2) {
      out.push(segment.slice(1, -1));
    }
  }
  return out;
}

export type { EndpointRow };
