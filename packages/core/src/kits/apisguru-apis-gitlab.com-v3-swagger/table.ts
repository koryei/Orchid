/**
 * Builds the endpoint manifest from the flat route table.
 *
 * Every row is `"METHOD /path operationId"`; rows are grouped by path so one
 * path template can carry several operations.
 */
import { ROUTE_ROWS_A } from "./routes-a";
import { ROUTE_ROWS_B } from "./routes-b";
import { ROUTE_ROWS_C } from "./routes-c";
import { ROUTE_ROWS_D } from "./routes-d";
import type { EndpointSpec, HttpMethod, Operation, Route } from "./types";

const ROUTE_ROWS: readonly string[] = [...ROUTE_ROWS_A, ...ROUTE_ROWS_B, ...ROUTE_ROWS_C, ...ROUTE_ROWS_D];

function parseRow(row: string): readonly [HttpMethod, string, string] {
  const firstSpace = row.indexOf(" ");
  const lastSpace = row.lastIndexOf(" ");
  if (firstSpace < 0 || lastSpace <= firstSpace) {
    throw new Error(`Malformed route row: ${row}`);
  }
  return [
    row.slice(0, firstSpace) as HttpMethod,
    row.slice(firstSpace + 1, lastSpace),
    row.slice(lastSpace + 1),
  ];
}

/** Group the flat rows into `[path, operations]` routes, preserving order. */
function buildRoutes(): readonly Route[] {
  const byPath = new Map<string, Operation[]>();
  for (const row of ROUTE_ROWS) {
    const [method, path, operationId] = parseRow(row);
    const operations = byPath.get(path);
    if (operations) {
      operations.push([method, operationId]);
    } else {
      byPath.set(path, [[method, operationId]]);
    }
  }
  return [...byPath.entries()].map(([path, operations]): Route => [path, operations]);
}

/** Every route of the OpenAPI document. */
export const ROUTES: readonly Route[] = buildRoutes();

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.flatMap(([path, ops]) =>
  ops.map(([method, operationId]): EndpointSpec => ({ method, path, operationId }))
);

/** Lookup of `operationId` to its OpenAPI operation. */
export const OPERATIONS_BY_ID: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);
