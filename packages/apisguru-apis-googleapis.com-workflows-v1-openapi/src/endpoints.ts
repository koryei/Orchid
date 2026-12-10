/**
 * Endpoint manifest for the Google Workflows API (v1), generated from
 * `specs/valid/apisguru-apis-googleapis.com-workflows-v1-openapi.json`.
 *
 * Every `(METHOD, path)` pair defined by the OpenAPI document appears exactly
 * once, so downstream SDK and MCP layers can prove 100% endpoint parity.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/v1/{name}", operationId: "workflows.projects.locations.workflows.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "workflows.projects.locations.workflows.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "workflows.projects.locations.workflows.patch" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "workflows.projects.locations.list" },
  {
    method: "GET",
    path: "/v1/{name}/operations",
    operationId: "workflows.projects.locations.operations.list",
  },
  {
    method: "GET",
    path: "/v1/{name}:listRevisions",
    operationId: "workflows.projects.locations.workflows.listRevisions",
  },
  {
    method: "GET",
    path: "/v1/{parent}/workflows",
    operationId: "workflows.projects.locations.workflows.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/workflows",
    operationId: "workflows.projects.locations.workflows.create",
  },
];
