import type { EndpointRow } from "./base";
import { ENDPOINTS_PART_1 } from "./part-1";
import { ENDPOINTS_PART_2 } from "./part-2";
import { ENDPOINTS_PART_3 } from "./part-3";

/** Every OpenAPI operation of the Azure API Management specification. */
export const ENDPOINTS: readonly EndpointRow[] = [
  ...ENDPOINTS_PART_1,
  ...ENDPOINTS_PART_2,
  ...ENDPOINTS_PART_3,
];

/** Names of the `{placeholder}` path parameters of a path template, in order. */
export function pathParamNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) names.push(name);
  }
  return names;
}
