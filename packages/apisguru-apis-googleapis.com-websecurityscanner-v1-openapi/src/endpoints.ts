/**
 * Endpoint manifest for the Web Security Scanner API (v1), transcribed from
 * `specs/valid/apisguru-apis-googleapis.com-websecurityscanner-v1-openapi.json`.
 *
 * Every `(METHOD, path)` pair of the OpenAPI document appears exactly once.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "DELETE",
    path: "/v1/{name}",
    operationId: "websecurityscanner.projects.scanConfigs.delete",
  },
  {
    method: "GET",
    path: "/v1/{name}",
    operationId: "websecurityscanner.projects.scanConfigs.scanRuns.findings.get",
  },
  {
    method: "PATCH",
    path: "/v1/{name}",
    operationId: "websecurityscanner.projects.scanConfigs.patch",
  },
  {
    method: "POST",
    path: "/v1/{name}:start",
    operationId: "websecurityscanner.projects.scanConfigs.start",
  },
  {
    method: "POST",
    path: "/v1/{name}:stop",
    operationId: "websecurityscanner.projects.scanConfigs.scanRuns.stop",
  },
  {
    method: "GET",
    path: "/v1/{parent}/crawledUrls",
    operationId: "websecurityscanner.projects.scanConfigs.scanRuns.crawledUrls.list",
  },
  {
    method: "GET",
    path: "/v1/{parent}/findingTypeStats",
    operationId: "websecurityscanner.projects.scanConfigs.scanRuns.findingTypeStats.list",
  },
  {
    method: "GET",
    path: "/v1/{parent}/findings",
    operationId: "websecurityscanner.projects.scanConfigs.scanRuns.findings.list",
  },
  {
    method: "GET",
    path: "/v1/{parent}/scanConfigs",
    operationId: "websecurityscanner.projects.scanConfigs.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/scanConfigs",
    operationId: "websecurityscanner.projects.scanConfigs.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/scanRuns",
    operationId: "websecurityscanner.projects.scanConfigs.scanRuns.list",
  },
];
