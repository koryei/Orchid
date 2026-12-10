/**
 * Endpoint manifest for the Google Network Connectivity API (v1), generated from
 * `specs/valid/apisguru-apis-googleapis.com-networkconnectivity-v1-openapi.json`.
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
  { method: "DELETE", path: "/v1/{name}", operationId: "networkconnectivity.projects.locations.spokes.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "networkconnectivity.projects.locations.spokes.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "networkconnectivity.projects.locations.spokes.patch" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "networkconnectivity.projects.locations.list" },
  {
    method: "GET",
    path: "/v1/{name}/operations",
    operationId: "networkconnectivity.projects.locations.operations.list",
  },
  {
    method: "POST",
    path: "/v1/{name}:acceptSpoke",
    operationId: "networkconnectivity.projects.locations.global.hubs.acceptSpoke",
  },
  {
    method: "POST",
    path: "/v1/{name}:cancel",
    operationId: "networkconnectivity.projects.locations.operations.cancel",
  },
  {
    method: "GET",
    path: "/v1/{name}:listSpokes",
    operationId: "networkconnectivity.projects.locations.global.hubs.listSpokes",
  },
  {
    method: "POST",
    path: "/v1/{name}:rejectSpoke",
    operationId: "networkconnectivity.projects.locations.global.hubs.rejectSpoke",
  },
  {
    method: "GET",
    path: "/v1/{parent}/groups",
    operationId: "networkconnectivity.projects.locations.global.hubs.groups.list",
  },
  {
    method: "GET",
    path: "/v1/{parent}/hubs",
    operationId: "networkconnectivity.projects.locations.global.hubs.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/hubs",
    operationId: "networkconnectivity.projects.locations.global.hubs.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/internalRanges",
    operationId: "networkconnectivity.projects.locations.internalRanges.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/internalRanges",
    operationId: "networkconnectivity.projects.locations.internalRanges.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/policyBasedRoutes",
    operationId: "networkconnectivity.projects.locations.global.policyBasedRoutes.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/policyBasedRoutes",
    operationId: "networkconnectivity.projects.locations.global.policyBasedRoutes.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/routeTables",
    operationId: "networkconnectivity.projects.locations.global.hubs.routeTables.list",
  },
  {
    method: "GET",
    path: "/v1/{parent}/routes",
    operationId: "networkconnectivity.projects.locations.global.hubs.routeTables.routes.list",
  },
  {
    method: "GET",
    path: "/v1/{parent}/serviceClasses",
    operationId: "networkconnectivity.projects.locations.serviceClasses.list",
  },
  {
    method: "GET",
    path: "/v1/{parent}/serviceConnectionMaps",
    operationId: "networkconnectivity.projects.locations.serviceConnectionMaps.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/serviceConnectionMaps",
    operationId: "networkconnectivity.projects.locations.serviceConnectionMaps.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/serviceConnectionPolicies",
    operationId: "networkconnectivity.projects.locations.serviceConnectionPolicies.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/serviceConnectionPolicies",
    operationId: "networkconnectivity.projects.locations.serviceConnectionPolicies.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/serviceConnectionTokens",
    operationId: "networkconnectivity.projects.locations.serviceConnectionTokens.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/serviceConnectionTokens",
    operationId: "networkconnectivity.projects.locations.serviceConnectionTokens.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/spokes",
    operationId: "networkconnectivity.projects.locations.spokes.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/spokes",
    operationId: "networkconnectivity.projects.locations.spokes.create",
  },
  {
    method: "GET",
    path: "/v1/{resource}:getIamPolicy",
    operationId: "networkconnectivity.projects.locations.spokes.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    operationId: "networkconnectivity.projects.locations.spokes.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    operationId: "networkconnectivity.projects.locations.spokes.testIamPermissions",
  },
];
