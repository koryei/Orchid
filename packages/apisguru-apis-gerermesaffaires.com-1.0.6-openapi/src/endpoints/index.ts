import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import { PART_3 } from "./part-3";

/** One OpenAPI operation exposed by the SDK and the MCP server. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  /** Names of the `{placeholder}` segments of {@link path}, in order. */
  readonly pathParams: readonly string[];
}

/**
 * Turns `"GET /spaces/{spaceId}/folders/{id}"` into a structured endpoint row.
 * operationId is the snake_case method + path, e.g. `get_spaces_spaceId_folders_id`.
 */
export function parseRow(row: string): EndpointSpec {
  const space = row.indexOf(" ");
  const method = row.slice(0, space).toUpperCase();
  const path = row.slice(space + 1).trim();
  const pathParams: string[] = [];
  for (const segment of path.split("/")) {
    if (segment.startsWith("{") && segment.endsWith("}")) {
      pathParams.push(segment.slice(1, -1));
    }
  }
  const slug = path
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => (segment.startsWith("{") ? segment.slice(1, -1) : segment.replace(/[^A-Za-z0-9]+/g, "_")))
    .join("_");
  return {
    method,
    path,
    operationId: `${method.toLowerCase()}_${slug}`,
    pathParams,
  };
}

/** Every operation of the GererMesAffaires API, in document order. */
export const ALL_ENDPOINTS: readonly EndpointSpec[] = [...PART_1, ...PART_2, ...PART_3].map(parseRow);
