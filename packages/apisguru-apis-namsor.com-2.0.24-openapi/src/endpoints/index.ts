import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import { PART_3 } from "./part-3";

/** One short row per OpenAPI operation: [METHOD, path, operationId]. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** Every operation of the NamSor API v2 document, in document order. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [...PART_1, ...PART_2, ...PART_3];

/** Names of the `{param}` placeholders of a path template, in order. */
export function pathParamNames(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter((name) => name.length > 0);
}

/** Path template with every `{param}` replaced by a value from `params`. */
export function fillPath(path: string, params: Readonly<Record<string, unknown>>): string {
  return path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === null) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return String(value);
  });
}
