import { ENDPOINT_ROWS_1 } from "./part-1.js";
import { ENDPOINT_ROWS_2 } from "./part-2.js";

export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE" | "PATCH" | "HEAD" | "OPTIONS";

export interface EndpointDef {
  method: HttpMethod;
  path: string;
  operationId: string;
  pathParams: readonly string[];
  queryParams: readonly string[];
}

const PATH_PARAM_RE = /\{([^}]+)\}/g;

export function parseEndpointRow(row: string): EndpointDef {
  const [method, path, operationId] = row.trim().split(/\s+/);
  if (!method || !path || !operationId) {
    throw new Error(`Malformed endpoint row: ${row}`);
  }
  const pathParams: string[] = [];
  for (const match of path.matchAll(PATH_PARAM_RE)) {
    const name = match[1];
    if (name && !pathParams.includes(name)) pathParams.push(name);
  }
  const hashIndex = path.indexOf("#");
  const queryParams =
    hashIndex >= 0
      ? path
          .slice(hashIndex + 1)
          .split(",")
          .map((part) => part.trim())
          .filter((part) => part.length > 0)
      : [];
  return {
    method: method as HttpMethod,
    path,
    operationId,
    pathParams,
    queryParams,
  };
}

export function parseEndpointRows(rows: readonly string[]): EndpointDef[] {
  return rows.map(parseEndpointRow);
}

export const ENDPOINTS: readonly EndpointDef[] = [
  ...parseEndpointRows(ENDPOINT_ROWS_1),
  ...parseEndpointRows(ENDPOINT_ROWS_2),
];

export const ENDPOINTS_BY_OPERATION: ReadonlyMap<string, EndpointDef> = new Map(
  ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

export function getEndpoint(operationId: string): EndpointDef {
  const endpoint = ENDPOINTS_BY_OPERATION.get(operationId);
  if (!endpoint) {
    throw new Error(`Unknown operationId: ${operationId}`);
  }
  return endpoint;
}
