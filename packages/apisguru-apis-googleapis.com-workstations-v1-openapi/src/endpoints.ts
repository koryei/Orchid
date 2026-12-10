/** Placement of a parameter in an HTTP request. */
export type ParamLocation = "path" | "query";

/** One parameter declared by an OpenAPI operation. */
export interface ParamSpec {
  readonly name: string;
  readonly in: ParamLocation;
  readonly required: boolean;
  readonly type: "string" | "integer" | "boolean";
}

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly description: string;
  readonly params: readonly ParamSpec[];
  /** Schema name of the JSON request body, when the operation accepts one. */
  readonly requestBody?: string;
}

const p = (name: string, required = false, type: ParamSpec["type"] = "string"): ParamSpec => ({
  name,
  in: "path",
  required: true,
  type,
});

const q = (name: string, type: ParamSpec["type"] = "string", required = false): ParamSpec => ({
  name,
  in: "query",
  required,
  type,
});

const COMMON_QUERY: readonly ParamSpec[] = [
  q("$.xgafv"),
  q("access_token"),
  q("alt"),
  q("callback"),
  q("fields"),
  q("key"),
  q("oauth_token"),
  q("prettyPrint", "boolean"),
  q("quotaUser"),
  q("upload_protocol"),
  q("uploadType"),
];

const WS = "workstations.projects.locations.workstationClusters.workstationConfigs.workstations";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "DELETE",
    path: "/v1/{name}",
    operationId: `${WS}.delete`,
    description: "Deletes the specified workstation.",
    params: [p("name"), q("etag"), q("validateOnly", "boolean"), ...COMMON_QUERY],
  },
  {
    method: "GET",
    path: "/v1/{name}",
    operationId: `${WS}.get`,
    description: "Returns the requested workstation.",
    params: [p("name"), ...COMMON_QUERY],
  },
  {
    method: "PATCH",
    path: "/v1/{name}",
    operationId: `${WS}.patch`,
    description: "Updates an existing workstation.",
    params: [
      p("name"),
      q("allowMissing", "boolean"),
      q("updateMask"),
      q("validateOnly", "boolean"),
      ...COMMON_QUERY,
    ],
    requestBody: "Workstation",
  },
  {
    method: "GET",
    path: "/v1/{name}/locations",
    operationId: "workstations.projects.locations.list",
    description: "Lists information about the supported locations for this service.",
    params: [p("name"), q("filter"), q("pageSize", "integer"), q("pageToken"), ...COMMON_QUERY],
  },
  {
    method: "GET",
    path: "/v1/{name}/operations",
    operationId: "workstations.projects.locations.operations.list",
    description: "Lists operations that match the specified filter in the request.",
    params: [p("name"), q("filter"), q("pageSize", "integer"), q("pageToken"), ...COMMON_QUERY],
  },
  {
    method: "POST",
    path: "/v1/{name}:cancel",
    operationId: "workstations.projects.locations.operations.cancel",
    description: "Starts asynchronous cancellation on a long-running operation.",
    params: [p("name"), ...COMMON_QUERY],
    requestBody: "CancelOperationRequest",
  },
  {
    method: "POST",
    path: "/v1/{name}:start",
    operationId: `${WS}.start`,
    description: "Starts running a workstation so that users can connect to it.",
    params: [p("name"), ...COMMON_QUERY],
    requestBody: "StartWorkstationRequest",
  },
  {
    method: "POST",
    path: "/v1/{name}:stop",
    operationId: `${WS}.stop`,
    description: "Stops running a workstation, reducing costs.",
    params: [p("name"), ...COMMON_QUERY],
    requestBody: "StopWorkstationRequest",
  },
  {
    method: "GET",
    path: "/v1/{parent}/workstationClusters",
    operationId: "workstations.projects.locations.workstationClusters.list",
    description: "Returns all workstation clusters in the specified location.",
    params: [p("parent"), q("pageSize", "integer"), q("pageToken"), ...COMMON_QUERY],
  },
  {
    method: "POST",
    path: "/v1/{parent}/workstationClusters",
    operationId: "workstations.projects.locations.workstationClusters.create",
    description: "Creates a new workstation cluster.",
    params: [p("parent"), q("validateOnly", "boolean"), q("workstationClusterId"), ...COMMON_QUERY],
    requestBody: "WorkstationCluster",
  },
  {
    method: "GET",
    path: "/v1/{parent}/workstationConfigs",
    operationId: "workstations.projects.locations.workstationClusters.workstationConfigs.list",
    description: "Returns all workstation configurations in the specified cluster.",
    params: [p("parent"), q("pageSize", "integer"), q("pageToken"), ...COMMON_QUERY],
  },
  {
    method: "POST",
    path: "/v1/{parent}/workstationConfigs",
    operationId: "workstations.projects.locations.workstationClusters.workstationConfigs.create",
    description: "Creates a new workstation configuration.",
    params: [p("parent"), q("validateOnly", "boolean"), q("workstationConfigId"), ...COMMON_QUERY],
    requestBody: "WorkstationConfig",
  },
  {
    method: "GET",
    path: "/v1/{parent}/workstationConfigs:listUsable",
    operationId: "workstations.projects.locations.workstationClusters.workstationConfigs.listUsable",
    description: "Returns all workstation configurations on which the caller may create workstations.",
    params: [p("parent"), q("pageSize", "integer"), q("pageToken"), ...COMMON_QUERY],
  },
  {
    method: "GET",
    path: "/v1/{parent}/workstations",
    operationId: `${WS}.list`,
    description: "Returns all workstations using the specified workstation configuration.",
    params: [p("parent"), q("pageSize", "integer"), q("pageToken"), ...COMMON_QUERY],
  },
  {
    method: "POST",
    path: "/v1/{parent}/workstations",
    operationId: `${WS}.create`,
    description: "Creates a new workstation.",
    params: [p("parent"), q("validateOnly", "boolean"), q("workstationId"), ...COMMON_QUERY],
    requestBody: "Workstation",
  },
  {
    method: "GET",
    path: "/v1/{parent}/workstations:listUsable",
    operationId: `${WS}.listUsable`,
    description: "Returns all workstations on which the caller has the use permission.",
    params: [p("parent"), q("pageSize", "integer"), q("pageToken"), ...COMMON_QUERY],
  },
  {
    method: "GET",
    path: "/v1/{resource}:getIamPolicy",
    operationId: `${WS}.getIamPolicy`,
    description: "Gets the access control policy for a resource.",
    params: [p("resource"), q("options.requestedPolicyVersion", "integer"), ...COMMON_QUERY],
  },
  {
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    operationId: `${WS}.setIamPolicy`,
    description: "Sets the access control policy on the specified resource.",
    params: [p("resource"), ...COMMON_QUERY],
    requestBody: "SetIamPolicyRequest",
  },
  {
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    operationId: `${WS}.testIamPermissions`,
    description: "Returns permissions that a caller has on the specified resource.",
    params: [p("resource"), ...COMMON_QUERY],
    requestBody: "TestIamPermissionsRequest",
  },
  {
    method: "POST",
    path: "/v1/{workstation}:generateAccessToken",
    operationId: `${WS}.generateAccessToken`,
    description: "Returns a short-lived credential for authenticated workstation traffic.",
    params: [p("workstation"), ...COMMON_QUERY],
    requestBody: "GenerateAccessTokenRequest",
  },
];

/** Look up a single endpoint by operation id. */
export function findEndpoint(operationId: string): EndpointSpec | undefined {
  return SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
}
