import type { EndpointTuple } from "./types";
import { PART_1 } from "./endpoints/part-1";
import { PART_2 } from "./endpoints/part-2";
import { PART_3 } from "./endpoints/part-3";
import { PART_4 } from "./endpoints/part-4";

/** Every OpenAPI operation of the Google Drive v2 document as compact tuples. */
export const ENDPOINT_TABLE: readonly EndpointTuple[] = [
  ...PART_1,
  ...PART_2,
  ...PART_3,
  ...PART_4,
];

/** Path template parameters of one endpoint path, e.g. `["fileId", "commentId"]`. */
export function pathParams(path: string): readonly string[] {
  const out: string[] = [];
  for (const segment of path.split("/")) {
    if (segment.startsWith("{") && segment.endsWith("}")) {
      out.push(segment.slice(1, -1));
    }
  }
  return out;
}
