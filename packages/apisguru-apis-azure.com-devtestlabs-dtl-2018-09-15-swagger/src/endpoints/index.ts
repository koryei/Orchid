import type { EndpointTuple } from "./row";
import { ENDPOINTS_1 } from "./part-1";
import { ENDPOINTS_2 } from "./part-2";
import { ENDPOINTS_3 } from "./part-3";

/** Every operation of the DevTest Labs 2018-09-15 OpenAPI document. */
export const ENDPOINT_TABLE: readonly EndpointTuple[] = [...ENDPOINTS_1, ...ENDPOINTS_2, ...ENDPOINTS_3];

/** Path template placeholders (`{name}`) of a path, in order of appearance. */
export function pathParams(path: string): string[] {
  const out: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !out.includes(name)) out.push(name);
  }
  return out;
}

/** Fill `{name}` placeholders from a params object. */
export function fillPath(path: string, params: Record<string, string>): string {
  return path.replace(/\{([^}]+)\}/g, (_whole, name: string) => {
    const value = params[name];
    if (value === undefined) throw new Error(`missing path parameter: ${name}`);
    return encodeURIComponent(value);
  });
}
