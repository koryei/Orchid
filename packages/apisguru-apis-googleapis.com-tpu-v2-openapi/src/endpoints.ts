/**
 * Endpoint manifest for the Cloud TPU API (v2), generated from
 * `specs/valid/apisguru-apis-googleapis.com-tpu-v2-openapi.json`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/v2/{name}", operationId: "tpu.projects.locations.queuedResources.delete" },
  { method: "GET", path: "/v2/{name}", operationId: "tpu.projects.locations.runtimeVersions.get" },
  { method: "PATCH", path: "/v2/{name}", operationId: "tpu.projects.locations.nodes.patch" },
  { method: "GET", path: "/v2/{name}/locations", operationId: "tpu.projects.locations.list" },
  { method: "GET", path: "/v2/{name}/operations", operationId: "tpu.projects.locations.operations.list" },
  { method: "POST", path: "/v2/{name}:cancel", operationId: "tpu.projects.locations.operations.cancel" },
  {
    method: "POST",
    path: "/v2/{name}:getGuestAttributes",
    operationId: "tpu.projects.locations.nodes.getGuestAttributes",
  },
  { method: "POST", path: "/v2/{name}:reset", operationId: "tpu.projects.locations.queuedResources.reset" },
  { method: "POST", path: "/v2/{name}:start", operationId: "tpu.projects.locations.nodes.start" },
  { method: "POST", path: "/v2/{name}:stop", operationId: "tpu.projects.locations.nodes.stop" },
  {
    method: "GET",
    path: "/v2/{parent}/acceleratorTypes",
    operationId: "tpu.projects.locations.acceleratorTypes.list",
  },
  { method: "GET", path: "/v2/{parent}/nodes", operationId: "tpu.projects.locations.nodes.list" },
  { method: "POST", path: "/v2/{parent}/nodes", operationId: "tpu.projects.locations.nodes.create" },
  {
    method: "GET",
    path: "/v2/{parent}/queuedResources",
    operationId: "tpu.projects.locations.queuedResources.list",
  },
  {
    method: "POST",
    path: "/v2/{parent}/queuedResources",
    operationId: "tpu.projects.locations.queuedResources.create",
  },
  {
    method: "GET",
    path: "/v2/{parent}/runtimeVersions",
    operationId: "tpu.projects.locations.runtimeVersions.list",
  },
  {
    method: "POST",
    path: "/v2/{parent}:generateServiceIdentity",
    operationId: "tpu.projects.locations.generateServiceIdentity",
  },
];
