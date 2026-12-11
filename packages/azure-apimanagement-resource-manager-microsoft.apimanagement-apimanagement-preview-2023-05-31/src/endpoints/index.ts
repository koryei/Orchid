import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import { PART_3 } from "./part-3";
import { PART_4 } from "./part-4";

/** Service root shared by every operation of the Azure API Management document. */
export const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

/** Workspace scope that prefixes every operation of this package. */
export const WORKSPACE_BASE = `${SERVICE_BASE}/workspaces`;

/** One table row: an OpenAPI operation plus everything derived from it. */
export interface EndpointRow {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly toolName: string;
  readonly pathParams: readonly string[];
}

const PART_ROWS: readonly string[] = [...PART_1, ...PART_2, ...PART_3, ...PART_4];

function pascalToSnake(value: string): string {
  return value.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** Derive a stable MCP tool name such as `workspace_list_by_service`. */
export function toToolName(operationId: string): string {
  return operationId.split("_").map(pascalToSnake).join("_");
}

function parseRow(raw: string): EndpointRow {
  const first = raw.indexOf("|");
  const second = raw.indexOf("|", first + 1);
  if (first < 0 || second < 0) {
    throw new Error(`Malformed endpoint row: ${raw}`);
  }
  const method = raw.slice(0, first);
  const relative = raw.slice(first + 1, second);
  const operationId = raw.slice(second + 1);
  const path = relative.startsWith("/") ? `${WORKSPACE_BASE}${relative}` : WORKSPACE_BASE;
  const pathParams: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !pathParams.includes(name)) {
      pathParams.push(name);
    }
  }
  return { method, path, operationId, toolName: toToolName(operationId), pathParams };
}

/** 100% of the operations of the OpenAPI document, table driven. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = PART_ROWS.map(parseRow);

/** Look up a table row by its OpenAPI operation id. */
export function findEndpoint(operationId: string): EndpointRow | undefined {
  return ENDPOINT_ROWS.find((row) => row.operationId === operationId);
}
