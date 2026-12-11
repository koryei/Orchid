/** A single OpenAPI operation exposed by the SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * Compact manifest rows, one per OpenAPI operation: `METHOD path`.
 * Parsed once into {@link SDK_ENDPOINTS} instead of one object literal per row,
 * and the operation id is derived from the path, keeping the table tiny.
 */
const ROWS = `
POST /v1/debug/{name}/items:searchByViewUrl
POST /v1/debug/{name}:checkAccess
GET /v1/debug/{parent}/items:forunmappedidentity
GET /v1/debug/{parent}/unmappedids
DELETE /v1/indexing/{name}
GET /v1/indexing/{name}
GET /v1/indexing/{name}/items
POST /v1/indexing/{name}/items:deleteQueueItems
POST /v1/indexing/{name}/items:poll
POST /v1/indexing/{name}/items:unreserve
DELETE /v1/indexing/{name}/schema
GET /v1/indexing/{name}/schema
PUT /v1/indexing/{name}/schema
POST /v1/indexing/{name}:index
POST /v1/indexing/{name}:push
POST /v1/indexing/{name}:upload
POST /v1/media/{resourceName}
POST /v1/query/search
GET /v1/query/sources
POST /v1/query/suggest
POST /v1/query:removeActivity
GET /v1/settings/customer
PATCH /v1/settings/customer
GET /v1/settings/datasources
POST /v1/settings/datasources
GET /v1/settings/searchapplications
POST /v1/settings/searchapplications
DELETE /v1/settings/{name}
GET /v1/settings/{name}
PATCH /v1/settings/{name}
PUT /v1/settings/{name}
POST /v1/settings/{name}:reset
GET /v1/stats/index
GET /v1/stats/index/{name}
GET /v1/stats/query
GET /v1/stats/query/{name}
GET /v1/stats/searchapplication
GET /v1/stats/session
GET /v1/stats/session/{name}
GET /v1/stats/user
GET /v1/stats/user/{name}
GET /v1/{name}
GET /v1/{name}/lro
POST /v1:initializeCustomer
`;

/** Derives an operation id from a path, e.g. `/v1/query/search`. */
function operationId(path: string): string {
  return `cloudsearch${path.replace(/[/:{}]+/g, ".").replace(/^\.?v1\.?/, ".").replace(/\.+$/, "")}`;
}

/** Machine-readable manifest: one entry per `(METHOD, path)` pair of the spec. */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ROWS.trim()
  .split("\n")
  .map((row) => {
    const [method = "", path = ""] = row.trim().split(" ");
    return { method, path, operationId: operationId(path) };
  });

/** Convenience map from `METHOD path` to the matching endpoint descriptor. */
export const SDK_ENDPOINTS_BY_KEY: ReadonlyMap<string, SdkEndpoint> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [`${endpoint.method} ${endpoint.path}`, endpoint])
);
