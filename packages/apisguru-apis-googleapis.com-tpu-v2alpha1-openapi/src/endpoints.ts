/**
 * Endpoint manifest for the Cloud TPU API (v2alpha1), derived from
 * `specs/valid/apisguru-apis-googleapis.com-tpu-v2alpha1-openapi.json`.
 *
 * Each entry carries the OpenAPI `(method, path, operationId)` triple plus the
 * path/query/body metadata the MCP server uses to build strict input schemas.
 */

/** Scalar type of an OpenAPI query parameter. */
export type QueryParamType = "string" | "integer" | "boolean";

/** One query parameter accepted by an operation. */
export interface QueryParamSpec {
  readonly name: string;
  readonly type: QueryParamType;
}

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly summary: string;
  readonly pathParams: readonly string[];
  readonly queryParams: readonly QueryParamSpec[];
  readonly hasBody: boolean;
}

const stringParam = (name: string): QueryParamSpec => ({ name, type: "string" });
const intParam = (name: string): QueryParamSpec => ({ name, type: "integer" });
const boolParam = (name: string): QueryParamSpec => ({ name, type: "boolean" });

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/v2alpha1/{name}/locations",
    operationId: "tpu.projects.locations.list",
    summary: "Lists information about the supported locations for this service.",
    pathParams: ["name"],
    queryParams: [stringParam("filter"), intParam("pageSize"), stringParam("pageToken")],
    hasBody: false,
  },
  {
    method: "GET",
    path: "/v2alpha1/{name}/operations",
    operationId: "tpu.projects.locations.operations.list",
    summary: "Lists operations that match the specified filter in the request.",
    pathParams: ["name"],
    queryParams: [stringParam("filter"), intParam("pageSize"), stringParam("pageToken")],
    hasBody: false,
  },
  {
    method: "POST",
    path: "/v2alpha1/{name}:cancel",
    operationId: "tpu.projects.locations.operations.cancel",
    summary: "Starts asynchronous cancellation on a long-running operation.",
    pathParams: ["name"],
    queryParams: [],
    hasBody: false,
  },
  {
    method: "POST",
    path: "/v2alpha1/{name}:getGuestAttributes",
    operationId: "tpu.projects.locations.nodes.getGuestAttributes",
    summary: "Retrieves the guest attributes for the node.",
    pathParams: ["name"],
    queryParams: [],
    hasBody: true,
  },
  {
    method: "POST",
    path: "/v2alpha1/{name}:reset",
    operationId: "tpu.projects.locations.queuedResources.reset",
    summary: "Resets a QueuedResource TPU instance.",
    pathParams: ["name"],
    queryParams: [],
    hasBody: true,
  },
  {
    method: "POST",
    path: "/v2alpha1/{name}:simulateMaintenanceEvent",
    operationId: "tpu.projects.locations.nodes.simulateMaintenanceEvent",
    summary: "Simulates a maintenance event.",
    pathParams: ["name"],
    queryParams: [],
    hasBody: true,
  },
  {
    method: "POST",
    path: "/v2alpha1/{name}:start",
    operationId: "tpu.projects.locations.nodes.start",
    summary: "Starts a node.",
    pathParams: ["name"],
    queryParams: [],
    hasBody: true,
  },
  {
    method: "POST",
    path: "/v2alpha1/{name}:stop",
    operationId: "tpu.projects.locations.nodes.stop",
    summary: "Stops a node. Only available with single TPU nodes.",
    pathParams: ["name"],
    queryParams: [],
    hasBody: true,
  },
  {
    method: "DELETE",
    path: "/v2alpha1/{name}",
    operationId: "tpu.projects.locations.queuedResources.delete",
    summary: "Deletes a QueuedResource TPU instance.",
    pathParams: ["name"],
    queryParams: [boolParam("force"), stringParam("requestId")],
    hasBody: false,
  },
  {
    method: "GET",
    path: "/v2alpha1/{name}",
    operationId: "tpu.projects.locations.runtimeVersions.get",
    summary: "Gets a runtime version.",
    pathParams: ["name"],
    queryParams: [],
    hasBody: false,
  },
  {
    method: "PATCH",
    path: "/v2alpha1/{name}",
    operationId: "tpu.projects.locations.nodes.patch",
    summary: "Updates the configurations of a node.",
    pathParams: ["name"],
    queryParams: [stringParam("updateMask")],
    hasBody: true,
  },
  {
    method: "GET",
    path: "/v2alpha1/{parent}/acceleratorTypes",
    operationId: "tpu.projects.locations.acceleratorTypes.list",
    summary: "Lists accelerator types supported by this API.",
    pathParams: ["parent"],
    queryParams: [
      stringParam("filter"),
      stringParam("orderBy"),
      intParam("pageSize"),
      stringParam("pageToken"),
    ],
    hasBody: false,
  },
  {
    method: "GET",
    path: "/v2alpha1/{parent}/nodes",
    operationId: "tpu.projects.locations.nodes.list",
    summary: "Lists nodes.",
    pathParams: ["parent"],
    queryParams: [intParam("pageSize"), stringParam("pageToken")],
    hasBody: false,
  },
  {
    method: "POST",
    path: "/v2alpha1/{parent}/nodes",
    operationId: "tpu.projects.locations.nodes.create",
    summary: "Creates a node.",
    pathParams: ["parent"],
    queryParams: [stringParam("nodeId"), stringParam("requestId")],
    hasBody: true,
  },
  {
    method: "GET",
    path: "/v2alpha1/{parent}/queuedResources",
    operationId: "tpu.projects.locations.queuedResources.list",
    summary: "Lists queued resources.",
    pathParams: ["parent"],
    queryParams: [intParam("pageSize"), stringParam("pageToken")],
    hasBody: false,
  },
  {
    method: "POST",
    path: "/v2alpha1/{parent}/queuedResources",
    operationId: "tpu.projects.locations.queuedResources.create",
    summary: "Creates a QueuedResource TPU instance.",
    pathParams: ["parent"],
    queryParams: [stringParam("queuedResourceId"), stringParam("requestId")],
    hasBody: true,
  },
  {
    method: "GET",
    path: "/v2alpha1/{parent}/reservations",
    operationId: "tpu.projects.locations.reservations.list",
    summary: "Retrieves the reservations for the given project in the given location.",
    pathParams: ["parent"],
    queryParams: [intParam("pageSize"), stringParam("pageToken")],
    hasBody: false,
  },
  {
    method: "GET",
    path: "/v2alpha1/{parent}/runtimeVersions",
    operationId: "tpu.projects.locations.runtimeVersions.list",
    summary: "Lists runtime versions supported by this API.",
    pathParams: ["parent"],
    queryParams: [
      stringParam("filter"),
      stringParam("orderBy"),
      intParam("pageSize"),
      stringParam("pageToken"),
    ],
    hasBody: false,
  },
  {
    method: "POST",
    path: "/v2alpha1/{parent}:generateServiceIdentity",
    operationId: "tpu.projects.locations.generateServiceIdentity",
    summary: "Generates the Cloud TPU service identity for the project.",
    pathParams: ["parent"],
    queryParams: [],
    hasBody: true,
  },
];
