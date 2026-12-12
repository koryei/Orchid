/**
 * Declarative route table for the Network Security API: one short row per
 * OpenAPI operation, expanded into the SDK endpoint manifest.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** `[method, path, operationId]` rows for 100% of the OpenAPI operations. */
export const ROUTES: readonly (readonly [string, string, string])[] = [
  ["POST", "/v1beta1/{addressGroup}:addItems", "networksecurity.projects.locations.addressGroups.addItems"],
  ["POST", "/v1beta1/{addressGroup}:cloneItems", "networksecurity.projects.locations.addressGroups.cloneItems"],
  ["GET", "/v1beta1/{addressGroup}:listReferences", "networksecurity.projects.locations.addressGroups.listReferences"],
  ["POST", "/v1beta1/{addressGroup}:removeItems", "networksecurity.projects.locations.addressGroups.removeItems"],
  ["DELETE", "/v1beta1/{name}", "networksecurity.projects.locations.urlLists.delete"],
  ["GET", "/v1beta1/{name}", "networksecurity.projects.locations.urlLists.get"],
  ["PATCH", "/v1beta1/{name}", "networksecurity.projects.locations.urlLists.patch"],
  ["GET", "/v1beta1/{name}/locations", "networksecurity.projects.locations.list"],
  ["GET", "/v1beta1/{name}/operations", "networksecurity.projects.locations.operations.list"],
  ["POST", "/v1beta1/{name}:cancel", "networksecurity.projects.locations.operations.cancel"],
  ["GET", "/v1beta1/{parent}/addressGroups", "networksecurity.projects.locations.addressGroups.list"],
  ["POST", "/v1beta1/{parent}/addressGroups", "networksecurity.projects.locations.addressGroups.create"],
  ["GET", "/v1beta1/{parent}/authorizationPolicies", "networksecurity.projects.locations.authorizationPolicies.list"],
  [
    "POST",
    "/v1beta1/{parent}/authorizationPolicies",
    "networksecurity.projects.locations.authorizationPolicies.create",
  ],
  ["GET", "/v1beta1/{parent}/clientTlsPolicies", "networksecurity.projects.locations.clientTlsPolicies.list"],
  ["POST", "/v1beta1/{parent}/clientTlsPolicies", "networksecurity.projects.locations.clientTlsPolicies.create"],
  [
    "GET",
    "/v1beta1/{parent}/firewallEndpointAssociations",
    "networksecurity.projects.locations.firewallEndpointAssociations.list",
  ],
  [
    "POST",
    "/v1beta1/{parent}/firewallEndpointAssociations",
    "networksecurity.projects.locations.firewallEndpointAssociations.create",
  ],
  ["GET", "/v1beta1/{parent}/firewallEndpoints", "networksecurity.organizations.locations.firewallEndpoints.list"],
  ["POST", "/v1beta1/{parent}/firewallEndpoints", "networksecurity.organizations.locations.firewallEndpoints.create"],
  [
    "GET",
    "/v1beta1/{parent}/gatewaySecurityPolicies",
    "networksecurity.projects.locations.gatewaySecurityPolicies.list",
  ],
  [
    "POST",
    "/v1beta1/{parent}/gatewaySecurityPolicies",
    "networksecurity.projects.locations.gatewaySecurityPolicies.create",
  ],
  ["GET", "/v1beta1/{parent}/rules", "networksecurity.projects.locations.gatewaySecurityPolicies.rules.list"],
  ["POST", "/v1beta1/{parent}/rules", "networksecurity.projects.locations.gatewaySecurityPolicies.rules.create"],
  [
    "GET",
    "/v1beta1/{parent}/securityProfileGroups",
    "networksecurity.organizations.locations.securityProfileGroups.list",
  ],
  [
    "POST",
    "/v1beta1/{parent}/securityProfileGroups",
    "networksecurity.organizations.locations.securityProfileGroups.create",
  ],
  ["GET", "/v1beta1/{parent}/securityProfiles", "networksecurity.organizations.locations.securityProfiles.list"],
  ["POST", "/v1beta1/{parent}/securityProfiles", "networksecurity.organizations.locations.securityProfiles.create"],
  ["GET", "/v1beta1/{parent}/serverTlsPolicies", "networksecurity.projects.locations.serverTlsPolicies.list"],
  ["POST", "/v1beta1/{parent}/serverTlsPolicies", "networksecurity.projects.locations.serverTlsPolicies.create"],
  ["GET", "/v1beta1/{parent}/tlsInspectionPolicies", "networksecurity.projects.locations.tlsInspectionPolicies.list"],
  [
    "POST",
    "/v1beta1/{parent}/tlsInspectionPolicies",
    "networksecurity.projects.locations.tlsInspectionPolicies.create",
  ],
  ["GET", "/v1beta1/{parent}/urlLists", "networksecurity.projects.locations.urlLists.list"],
  ["POST", "/v1beta1/{parent}/urlLists", "networksecurity.projects.locations.urlLists.create"],
  ["GET", "/v1beta1/{resource}:getIamPolicy", "networksecurity.projects.locations.serverTlsPolicies.getIamPolicy"],
  ["POST", "/v1beta1/{resource}:setIamPolicy", "networksecurity.projects.locations.serverTlsPolicies.setIamPolicy"],
  [
    "POST",
    "/v1beta1/{resource}:testIamPermissions",
    "networksecurity.projects.locations.serverTlsPolicies.testIamPermissions",
  ],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Index the manifest by operation id for O(1) dispatch. */
export function indexEndpoints(endpoints: readonly EndpointSpec[]): ReadonlyMap<string, EndpointSpec> {
  return new Map(endpoints.map((endpoint) => [endpoint.operationId, endpoint]));
}

/** Unique `{placeholder}` names of a path template, in declaration order. */
export function pathParamNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}
