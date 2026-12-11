/**
 * The complete endpoint table: part 1 plus part 2, with each row's path suffix
 * expanded into its absolute ARM path.
 */
import { ENDPOINT_ROWS_PART_1 } from "./part-1";
import { ENDPOINT_ROWS_PART_2 } from "./part-2";
import { API_BASE_PATH, pathParameterNames, type EndpointRow } from "./types";

/** Every `(METHOD, path, operationId)` triple of the OpenAPI document. */
export const ENDPOINT_TABLE: readonly EndpointRow[] = [...ENDPOINT_ROWS_PART_1, ...ENDPOINT_ROWS_PART_2];

/** Expands a row's path suffix into the absolute request path. */
export function rowPath(row: EndpointRow): string {
  return `${API_BASE_PATH}${row[1]}`;
}

export { API_BASE_PATH, pathParameterNames };
export type { EndpointRow };
