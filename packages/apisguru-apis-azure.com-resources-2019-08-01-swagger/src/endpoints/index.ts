import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import { PART_3 } from "./part-3";

/** One OpenAPI operation: `[METHOD, path, operationId]`. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/**
 * The complete operation table of the ResourceManagementClient document.
 * The SDK manifest and the MCP tool catalogue are both derived from it.
 */
export const ENDPOINT_TABLE: readonly EndpointRow[] = [...PART_1, ...PART_2, ...PART_3];

/** Extract the `{name}` path parameters of a templated path, in order. */
export function pathParams(path: string): readonly string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^{}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}
