/**
 * Table-driven endpoint manifest for the Opto 22 PAC Control REST API: the
 * rows of both table parts expanded into endpoint objects and indexed by
 * operation id so the SDK and the MCP server share one source of truth.
 */
import type { EndpointSpec } from "./types";
import { ROWS_1 } from "./rows-1";
import { ROWS_2 } from "./rows-2";

function toEndpoint(line: string): EndpointSpec {
  const [method, path, operationId] = line.split(" ");
  return { method: method ?? "", path: path ?? "", operationId: operationId ?? "" };
}

/** Every endpoint of the table, in document order. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [...ROWS_1, ...ROWS_2].map(toEndpoint);

/** Operation id to endpoint lookup used for dispatch. */
export const ENDPOINT_INDEX: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);
