/**
 * Table-driven description of every operation of the GraphHopper Directions API
 * (`apisguru-apis-graphhopper.com-1.0.0-openapi`).
 *
 * One row per `(METHOD, path)` pair keeps the SDK tiny: the generic request
 * function in `client.ts` and the MCP tool factory in `mcp.ts` are both built
 * from this single table.
 */

/** HTTP methods used by the GraphHopper Directions API. */
export type HttpMethod = "GET" | "POST";

/** One OpenAPI operation. */
export interface EndpointRow {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
  readonly tag: string;
  readonly summary: string;
  /** True when the operation accepts a JSON request body. */
  readonly hasBody: boolean;
}

/** 100% of the operations defined in the OpenAPI document. */
export const ENDPOINTS: readonly EndpointRow[] = [
  {
    method: "POST",
    path: "/cluster",
    operationId: "solveClusteringProblem",
    tag: "Cluster API",
    summary: "POST Cluster Endpoint",
    hasBody: true,
  },
  {
    method: "POST",
    path: "/cluster/calculate",
    operationId: "asyncClusteringProblem",
    tag: "Cluster API",
    summary: "Batch Cluster Endpoint",
    hasBody: true,
  },
  {
    method: "GET",
    path: "/cluster/solution/{jobId}",
    operationId: "getClusterSolution",
    tag: "Cluster API",
    summary: "GET Batch Solution Endpoint",
    hasBody: false,
  },
  {
    method: "GET",
    path: "/geocode",
    operationId: "getGeocode",
    tag: "Geocoding API",
    summary: "Geocoding Endpoint",
    hasBody: false,
  },
  {
    method: "GET",
    path: "/isochrone",
    operationId: "getIsochrone",
    tag: "Isochrone API",
    summary: "Isochrone Endpoint",
    hasBody: false,
  },
  {
    method: "POST",
    path: "/match",
    operationId: "postGPX",
    tag: "Map Matching API",
    summary: "Map-match a GPX file",
    hasBody: true,
  },
  {
    method: "GET",
    path: "/matrix",
    operationId: "getMatrix",
    tag: "Matrix API",
    summary: "GET Matrix Endpoint",
    hasBody: false,
  },
  {
    method: "POST",
    path: "/matrix",
    operationId: "postMatrix",
    tag: "Matrix API",
    summary: "POST Matrix Endpoint",
    hasBody: true,
  },
  {
    method: "POST",
    path: "/matrix/calculate",
    operationId: "calculateMatrix",
    tag: "Matrix API",
    summary: "Batch Matrix Endpoint",
    hasBody: true,
  },
  {
    method: "GET",
    path: "/matrix/solution/{jobId}",
    operationId: "getMatrixSolution",
    tag: "Matrix API",
    summary: "GET Batch Matrix Endpoint",
    hasBody: false,
  },
  {
    method: "GET",
    path: "/route",
    operationId: "getRoute",
    tag: "Routing API",
    summary: "GET Route Endpoint",
    hasBody: false,
  },
  {
    method: "POST",
    path: "/route",
    operationId: "postRoute",
    tag: "Routing API",
    summary: "POST Route Endpoint",
    hasBody: true,
  },
  {
    method: "GET",
    path: "/route/info",
    operationId: "getRouteInfo",
    tag: "Routing API",
    summary: "Coverage information",
    hasBody: false,
  },
  {
    method: "POST",
    path: "/vrp",
    operationId: "solveVRP",
    tag: "Route Optimization API",
    summary: "POST route optimization problem",
    hasBody: true,
  },
  {
    method: "POST",
    path: "/vrp/optimize",
    operationId: "asyncVRP",
    tag: "Route Optimization API",
    summary: "POST route optimization problem (batch mode)",
    hasBody: true,
  },
  {
    method: "GET",
    path: "/vrp/solution/{jobId}",
    operationId: "getSolution",
    tag: "Route Optimization API",
    summary: "GET the solution (batch mode)",
    hasBody: false,
  },
];

/** Names of the `{placeholder}` path parameters of a path template. */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}
