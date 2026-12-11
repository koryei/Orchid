/**
 * Helpers shared by the SDK and the MCP server: path templating and tool names.
 */
import { ENDPOINTS_PART_1 } from "./part-1";
import { ENDPOINTS_PART_2 } from "./part-2";

/** One OpenAPI operation: `[METHOD, path, operationId]`. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** Every operation of the OpenAPI document, in document order. */
export const ENDPOINT_TABLE: readonly EndpointRow[] = [...ENDPOINTS_PART_1, ...ENDPOINTS_PART_2];

/** Path template parameters of a path, e.g. `/a/{b}/{c}` gives `["b", "c"]`. */
export function pathParams(template: string): string[] {
  const names: string[] = [];
  const re = /\{([^}]+)\}/g;
  let match = re.exec(template);
  while (match !== null) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
    match = re.exec(template);
  }
  return names;
}

/** Replace `{name}` placeholders with values from a parameter bag. */
export function fillPath(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (whole, name: string) => {
    const value = values[name];
    return value === undefined ? whole : encodeURIComponent(value);
  });
}

/** Stable snake_case tool name derived from an operation id. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}
