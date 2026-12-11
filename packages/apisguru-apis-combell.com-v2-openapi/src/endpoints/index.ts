import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import { PART_3 } from "./part-3";
import { PART_4 } from "./part-4";
import type { EndpointRow } from "./row";

export type { EndpointRow, HttpMethod } from "./row";

export const ENDPOINT_TABLE: readonly EndpointRow[] = [...PART_1, ...PART_2, ...PART_3, ...PART_4];

export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const segment of path.split("/")) {
    if (segment.startsWith("{") && segment.endsWith("}")) {
      const name = segment.slice(1, -1);
      if (name.length > 0 && !names.includes(name)) names.push(name);
    }
  }
  return names;
}

export function toolNameFor(row: EndpointRow): string {
  const [, path, operationId] = row;
  const suffix = path.replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  return `${operationId}_${suffix}`.slice(0, 64);
}
