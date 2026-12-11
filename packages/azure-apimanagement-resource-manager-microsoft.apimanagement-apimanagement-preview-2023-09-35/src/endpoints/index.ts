import { API_ROWS } from "./part-1";
import { API_ROWS_TAIL } from "./part-2";
import { API_PREFIX, PATH_PARAM } from "./types";
import type { EndpointRow } from "./types";

export type { EndpointRow } from "./types";
export { API_PREFIX } from "./types";

/** Every operation of the OpenAPI document as compact rows. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [...API_ROWS, ...API_ROWS_TAIL];

/** Full OpenAPI path template for a row. */
export function fullPath(row: EndpointRow): string {
  return `${API_PREFIX}${row[1]}`;
}

/** `{name}` path placeholders of a row (prefix included), in template order. */
export function pathParams(row: EndpointRow): string[] {
  const template = fullPath(row);
  return [...template.matchAll(new RegExp(PATH_PARAM.source, "g"))].map((match) => match[1] ?? "");
}
