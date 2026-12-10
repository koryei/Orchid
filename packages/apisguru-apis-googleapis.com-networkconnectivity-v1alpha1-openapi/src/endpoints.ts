/**
 * Endpoint manifest for the Network Connectivity API (v1alpha1), derived from
 * `specs/valid/apisguru-apis-googleapis.com-networkconnectivity-v1alpha1-openapi.json`.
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
    path: "/v1alpha1/{name}",
    operationId: "networkconnectivity.projects.locations.spokes.delete",
  },
  {
    method: "GET",
    path: "/v1alpha1/{name}",
    operationId: "networkconnectivity.projects.locations.spokes.get",
  },
  {
    method: "PATCH",
    path: "/v1alpha1/{name}",
    operationId: "networkconnectivity.projects.locations.spokes.patch",
  },
  {
    method: "GET",
    path: "/v1alpha1/{name}/locations",
    operationId: "networkconnectivity.projects.locations.list",
  },
  {
    method: "GET",
    path: "/v1alpha1/{name}/operations",
    operationId: "networkconnectivity.projects.locations.operations.list",
  },
  {
    method: "POST",
    path: "/v1alpha1/{name}:cancel",
    operationId: "networkconnectivity.projects.locations.operations.cancel",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/hubs",
    operationId: "networkconnectivity.projects.locations.global.hubs.list",
  },
  {
    method: "POST",
    path: "/v1alpha1/{parent}/hubs",
    operationId: "networkconnectivity.projects.locations.global.hubs.create",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/internalRanges",
    operationId: "networkconnectivity.projects.locations.internalRanges.list",
  },
  {
    method: "POST",
    path: "/v1alpha1/{parent}/internalRanges",
    operationId: "networkconnectivity.projects.locations.internalRanges.create",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/spokes",
    operationId: "networkconnectivity.projects.locations.spokes.list",
  },
  {
    method: "POST",
    path: "/v1alpha1/{parent}/spokes",
    operationId: "networkconnectivity.projects.locations.spokes.create",
  },
  {
    method: "GET",
    path: "/v1alpha1/{resource}:getIamPolicy",
    operationId: "networkconnectivity.projects.locations.spokes.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1alpha1/{resource}:setIamPolicy",
    operationId: "networkconnectivity.projects.locations.spokes.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1alpha1/{resource}:testIamPermissions",
    operationId: "networkconnectivity.projects.locations.spokes.testIamPermissions",
  },
];
