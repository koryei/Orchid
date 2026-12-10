/**
 * Endpoint manifest for the SAS Portal API (v1alpha1), taken 1:1 from
 * `specs/valid/apisguru-apis-googleapis.com-prod_tt_sasportal-v1alpha1-openapi.json`.
 *
 * Every `(METHOD, path)` pair of the OpenAPI document appears exactly once so the
 * SDK and the MCP server can prove 100% endpoint parity.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE = "/v1alpha1";

function operation(method: string, path: string, operationId: string): EndpointSpec {
  return { method, path: `${SERVICE}${path}`, operationId };
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  operation("GET", "/customers", "prod_tt_sasportal.customers.list"),
  operation("GET", "/customers:listGcpProjectDeployments", "prod_tt_sasportal.customers.listGcpProjectDeployments"),
  operation("GET", "/customers:listLegacyOrganizations", "prod_tt_sasportal.customers.listLegacyOrganizations"),
  operation("POST", "/customers:migrateOrganization", "prod_tt_sasportal.customers.migrateOrganization"),
  operation("POST", "/customers:provisionDeployment", "prod_tt_sasportal.customers.provisionDeployment"),
  operation("POST", "/customers:setupSasAnalytics", "prod_tt_sasportal.customers.setupSasAnalytics"),
  operation("POST", "/installer:generateSecret", "prod_tt_sasportal.installer.generateSecret"),
  operation("POST", "/installer:validate", "prod_tt_sasportal.installer.validate"),
  operation("POST", "/policies:get", "prod_tt_sasportal.policies.get"),
  operation("POST", "/policies:set", "prod_tt_sasportal.policies.set"),
  operation("POST", "/policies:test", "prod_tt_sasportal.policies.test"),
  operation("DELETE", "/{name}", "prod_tt_sasportal.nodes.nodes.delete"),
  operation("GET", "/{name}", "prod_tt_sasportal.nodes.nodes.get"),
  operation("PATCH", "/{name}", "prod_tt_sasportal.nodes.nodes.patch"),
  operation("POST", "/{name}:move", "prod_tt_sasportal.nodes.nodes.move"),
  operation("POST", "/{name}:signDevice", "prod_tt_sasportal.nodes.devices.signDevice"),
  operation("PATCH", "/{name}:updateSigned", "prod_tt_sasportal.nodes.devices.updateSigned"),
  operation("GET", "/{parent}/deployments", "prod_tt_sasportal.nodes.nodes.deployments.list"),
  operation("POST", "/{parent}/deployments", "prod_tt_sasportal.nodes.nodes.deployments.create"),
  operation("GET", "/{parent}/devices", "prod_tt_sasportal.nodes.nodes.devices.list"),
  operation("POST", "/{parent}/devices", "prod_tt_sasportal.nodes.nodes.devices.create"),
  operation("POST", "/{parent}/devices:createSigned", "prod_tt_sasportal.nodes.nodes.devices.createSigned"),
  operation("GET", "/{parent}/nodes", "prod_tt_sasportal.nodes.nodes.nodes.list"),
  operation("POST", "/{parent}/nodes", "prod_tt_sasportal.nodes.nodes.nodes.create"),
];
