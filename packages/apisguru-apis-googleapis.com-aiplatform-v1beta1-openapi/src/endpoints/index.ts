import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import { PART_3 } from "./part-3";
import type { EndpointDescriptor, EndpointRow } from "./types";

export type { EndpointDescriptor, EndpointRow } from "./types";

const ROWS: readonly EndpointRow[] = [...PART_1, ...PART_2, ...PART_3];

/** Every `(METHOD, path)` pair of the OpenAPI document, deduplicated. */
export const ENDPOINTS: readonly EndpointDescriptor[] = (() => {
  const seen = new Set<string>();
  const out: EndpointDescriptor[] = [];
  for (const [method, path, operationId] of ROWS) {
    const key = `${method} ${path}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ method, path, operationId });
  }
  return out;
})();

/** Path placeholders of a path template, in declaration order. */
export function pathParamNames(pathTemplate: string): string[] {
  const names: string[] = [];
  const re = /\{([^}]+)\}/g;
  let match = re.exec(pathTemplate);
  while (match !== null) {
    const name = match[1] as string;
    if (!names.includes(name)) names.push(name);
    match = re.exec(pathTemplate);
  }
  return names;
}
