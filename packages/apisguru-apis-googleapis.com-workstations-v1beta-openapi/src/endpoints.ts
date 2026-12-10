/**
 * Endpoint manifest for the Cloud Workstations API (v1beta), generated from
 * `specs/valid/apisguru-apis-googleapis.com-workstations-v1beta-openapi.json`.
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
    path: "/v1beta/{name}",
    operationId: "workstations.projects.locations.workstationClusters.workstationConfigs.workstations.delete",
  },
  {
    method: "GET",
    path: "/v1beta/{name}",
    operationId: "workstations.projects.locations.workstationClusters.workstationConfigs.workstations.get",
  },
  {
    method: "PATCH",
    path: "/v1beta/{name}",
    operationId: "workstations.projects.locations.workstationClusters.workstationConfigs.workstations.patch",
  },
  {
    method: "GET",
    path: "/v1beta/{name}/operations",
    operationId: "workstations.projects.locations.operations.list",
  },
  {
    method: "POST",
    path: "/v1beta/{name}:cancel",
    operationId: "workstations.projects.locations.operations.cancel",
  },
  {
    method: "POST",
    path: "/v1beta/{name}:start",
    operationId: "workstations.projects.locations.workstationClusters.workstationConfigs.workstations.start",
  },
  {
    method: "POST",
    path: "/v1beta/{name}:stop",
    operationId: "workstations.projects.locations.workstationClusters.workstationConfigs.workstations.stop",
  },
  {
    method: "GET",
    path: "/v1beta/{parent}/workstationClusters",
    operationId: "workstations.projects.locations.workstationClusters.list",
  },
  {
    method: "POST",
    path: "/v1beta/{parent}/workstationClusters",
    operationId: "workstations.projects.locations.workstationClusters.create",
  },
  {
    method: "GET",
    path: "/v1beta/{parent}/workstationConfigs",
    operationId: "workstations.projects.locations.workstationClusters.workstationConfigs.list",
  },
  {
    method: "POST",
    path: "/v1beta/{parent}/workstationConfigs",
    operationId: "workstations.projects.locations.workstationClusters.workstationConfigs.create",
  },
  {
    method: "GET",
    path: "/v1beta/{parent}/workstationConfigs:listUsable",
    operationId: "workstations.projects.locations.workstationClusters.workstationConfigs.listUsable",
  },
  {
    method: "GET",
    path: "/v1beta/{parent}/workstations",
    operationId: "workstations.projects.locations.workstationClusters.workstationConfigs.workstations.list",
  },
  {
    method: "POST",
    path: "/v1beta/{parent}/workstations",
    operationId: "workstations.projects.locations.workstationClusters.workstationConfigs.workstations.create",
  },
  {
    method: "GET",
    path: "/v1beta/{parent}/workstations:listUsable",
    operationId: "workstations.projects.locations.workstationClusters.workstationConfigs.workstations.listUsable",
  },
  {
    method: "GET",
    path: "/v1beta/{resource}:getIamPolicy",
    operationId: "workstations.projects.locations.workstationClusters.workstationConfigs.workstations.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1beta/{resource}:setIamPolicy",
    operationId: "workstations.projects.locations.workstationClusters.workstationConfigs.workstations.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1beta/{resource}:testIamPermissions",
    operationId: "workstations.projects.locations.workstationClusters.workstationConfigs.workstations.testIamPermissions",
  },
  {
    method: "POST",
    path: "/v1beta/{workstation}:generateAccessToken",
    operationId: "workstations.projects.locations.workstationClusters.workstationConfigs.workstations.generateAccessToken",
  },
];

/** Operation id union of every manifest entry. */
export type OperationId = string;

/** Path parameters declared by a path template such as `/v1beta/{name}:start`. */
export type PathParamNames<Template extends string> = Template extends `${string}{${infer Name}}${infer Rest}`
  ? Name | PathParamNames<Rest>
  : never;
