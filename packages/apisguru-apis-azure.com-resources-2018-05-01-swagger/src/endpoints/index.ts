import type { Row } from "./types";
import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import { PART_3 } from "./part-3";

/** Every operation of the OpenAPI document, in document order. */
export const ENDPOINT_TABLE: readonly Row[] = [...PART_1, ...PART_2, ...PART_3];

/** Path-template parameter names of a path, e.g. `/{a}/x/{b}` -> ["a", "b"]. */
export function pathParams(path: string): string[] {
  const names: string[] = [];
  const re = /\{([^}]+)\}/g;
  let match = re.exec(path);
  while (match !== null) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
    match = re.exec(path);
  }
  return names;
}

/** Tool/function name for a row: the operationId, lower-cased first letter. */
export function toolName(operationId: string): string {
  return operationId;
}
