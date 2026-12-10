/**
 * Endpoint manifest for the GKE Hub API (v1beta).
 *
 * Every `(METHOD, path)` pair of the OpenAPI document is listed here so the SDK
 * and the MCP server share one source of truth (100% endpoint parity).
 */

/** One operation of the API. */
export interface EndpointSpec {
  /** Uppercase HTTP method. */
  readonly method: string;
  /** OpenAPI path template, e.g. `/v1beta/{parent}/memberships`. */
  readonly path: string;
  /** Stable operation id from the OpenAPI document. */
  readonly operationId: string;
}

/** Complete operation manifest (25 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "DELETE",
    path: "/v1beta/{name}",
    operationId: "gkehub.projects.locations.scopes.rbacrolebindings.delete",
  },
  {
    method: "GET",
    path: "/v1beta/{name}",
    operationId: "gkehub.projects.locations.scopes.rbacrolebindings.get",
  },
  {
    method: "PATCH",
    path: "/v1beta/{name}",
    operationId: "gkehub.projects.locations.scopes.rbacrolebindings.patch",
  },
  {
    method: "GET",
    path: "/v1beta/{name}/locations",
    operationId: "gkehub.projects.locations.list",
  },
  {
    method: "GET",
    path: "/v1beta/{name}/operations",
    operationId: "gkehub.projects.locations.operations.list",
  },
  {
    method: "POST",
    path: "/v1beta/{name}:cancel",
    operationId: "gkehub.projects.locations.operations.cancel",
  },
  {
    method: "GET",
    path: "/v1beta/{name}:generateConnectManifest",
    operationId: "gkehub.projects.locations.memberships.generateConnectManifest",
  },
  {
    method: "GET",
    path: "/v1beta/{parent}/bindings",
    operationId: "gkehub.projects.locations.memberships.bindings.list",
  },
  {
    method: "POST",
    path: "/v1beta/{parent}/bindings",
    operationId: "gkehub.projects.locations.memberships.bindings.create",
  },
  {
    method: "GET",
    path: "/v1beta/{parent}/features",
    operationId: "gkehub.projects.locations.features.list",
  },
  {
    method: "POST",
    path: "/v1beta/{parent}/features",
    operationId: "gkehub.projects.locations.features.create",
  },
  {
    method: "GET",
    path: "/v1beta/{parent}/fleets",
    operationId: "gkehub.projects.locations.fleets.list",
  },
  {
    method: "POST",
    path: "/v1beta/{parent}/fleets",
    operationId: "gkehub.projects.locations.fleets.create",
  },
  {
    method: "GET",
    path: "/v1beta/{parent}/memberships",
    operationId: "gkehub.projects.locations.memberships.list",
  },
  {
    method: "POST",
    path: "/v1beta/{parent}/memberships",
    operationId: "gkehub.projects.locations.memberships.create",
  },
  {
    method: "GET",
    path: "/v1beta/{parent}/namespaces",
    operationId: "gkehub.projects.locations.scopes.namespaces.list",
  },
  {
    method: "POST",
    path: "/v1beta/{parent}/namespaces",
    operationId: "gkehub.projects.locations.scopes.namespaces.create",
  },
  {
    method: "GET",
    path: "/v1beta/{parent}/rbacrolebindings",
    operationId: "gkehub.projects.locations.scopes.rbacrolebindings.list",
  },
  {
    method: "POST",
    path: "/v1beta/{parent}/rbacrolebindings",
    operationId: "gkehub.projects.locations.scopes.rbacrolebindings.create",
  },
  {
    method: "POST",
    path: "/v1beta/{parent}/rbacrolebindings:generateMembershipRBACRoleBindingYAML",
    operationId: "gkehub.projects.locations.memberships.rbacrolebindings.generateMembershipRBACRoleBindingYAML",
  },
  {
    method: "GET",
    path: "/v1beta/{parent}/scopes",
    operationId: "gkehub.projects.locations.scopes.list",
  },
  {
    method: "POST",
    path: "/v1beta/{parent}/scopes",
    operationId: "gkehub.projects.locations.scopes.create",
  },
  {
    method: "GET",
    path: "/v1beta/{resource}:getIamPolicy",
    operationId: "gkehub.projects.locations.scopes.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1beta/{resource}:setIamPolicy",
    operationId: "gkehub.projects.locations.scopes.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1beta/{resource}:testIamPermissions",
    operationId: "gkehub.projects.locations.scopes.testIamPermissions",
  },
];
