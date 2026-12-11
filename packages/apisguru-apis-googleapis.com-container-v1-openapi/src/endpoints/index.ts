/**
 * Endpoint table aggregator. Parses the compact `"<METHOD> <path> <operationId>"`
 * rows into structured {@link EndpointDescriptor} records used by the SDK and
 * the MCP server.
 */
import { ENDPOINT_ROWS as PART_1 } from "./part-1";

/** A single OpenAPI operation described by the table. */
export interface EndpointDescriptor {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  /** Path template parameter names, in template order. */
  readonly pathParams: readonly string[];
}

const ALL_ROWS: readonly string[] = [...PART_1];

/** Extracts `{name}` placeholders from a path template. */
export function pathParamNames(pathTemplate: string): string[] {
  const names: string[] = [];
  const re = /\{([^}]+)\}/g;
  let match = re.exec(pathTemplate);
  while (match !== null) {
    names.push(match[1] as string);
    match = re.exec(pathTemplate);
  }
  return names;
}

/** Every endpoint of the API, in table order. */
export const ENDPOINTS: readonly EndpointDescriptor[] = ALL_ROWS.map((row) => {
  const parts = row.trim().split(/\s+/);
  const method = (parts[0] as string).toUpperCase();
  const path = parts[1] as string;
  const operationId = parts.slice(2).join(" ");
  return { method, path, operationId, pathParams: pathParamNames(path) };
});
