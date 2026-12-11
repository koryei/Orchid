import type { EndpointRow } from "./types";

/** Second half of the BeyondCorp v1alpha operation table. */
export const ENDPOINT_ROWS_PART_2: readonly EndpointRow[] = [
  {
    method: "GET",
    path: "/v1alpha/{parent}/browserDlpRules",
    operationId: "beyondcorp.organizations.locations.global.partnerTenants.browserDlpRules.list",
    summary: "Lists browser DLP rules for a partner tenant.",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/browserDlpRules",
    operationId: "beyondcorp.organizations.locations.global.partnerTenants.browserDlpRules.create",
    summary: "Creates a browser DLP rule for a partner tenant.",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/connections",
    operationId: "beyondcorp.projects.locations.connections.list",
    summary: "Lists connections in a project and location.",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/connections",
    operationId: "beyondcorp.projects.locations.connections.create",
    summary: "Creates a new connection.",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/connections:resolve",
    operationId: "beyondcorp.projects.locations.connections.resolve",
    summary: "Resolves connection details for a given connector.",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/connectors",
    operationId: "beyondcorp.projects.locations.connectors.list",
    summary: "Lists connectors in a project and location.",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/connectors",
    operationId: "beyondcorp.projects.locations.connectors.create",
    summary: "Creates a new connector.",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/insights",
    operationId: "beyondcorp.projects.locations.insights.list",
    summary: "Lists the insight metadata available for a parent resource.",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/partnerTenants",
    operationId: "beyondcorp.organizations.locations.global.partnerTenants.list",
    summary: "Lists partner tenants in an organization.",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/partnerTenants",
    operationId: "beyondcorp.organizations.locations.global.partnerTenants.create",
    summary: "Creates a partner tenant in an organization.",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/proxyConfigs",
    operationId: "beyondcorp.organizations.locations.global.partnerTenants.proxyConfigs.list",
    summary: "Lists proxy configurations for a partner tenant.",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/proxyConfigs",
    operationId: "beyondcorp.organizations.locations.global.partnerTenants.proxyConfigs.create",
    summary: "Creates a proxy configuration for a partner tenant.",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/subscriptions",
    operationId: "beyondcorp.organizations.locations.subscriptions.list",
    summary: "Lists subscriptions in an organization and location.",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/subscriptions",
    operationId: "beyondcorp.organizations.locations.subscriptions.create",
    summary: "Creates a subscription for an organization.",
  },
  {
    method: "GET",
    path: "/v1alpha/{resource}:getIamPolicy",
    operationId: "beyondcorp.projects.locations.netConnections.getIamPolicy",
    summary: "Reads the IAM access control policy of a resource.",
  },
  {
    method: "POST",
    path: "/v1alpha/{resource}:setIamPolicy",
    operationId: "beyondcorp.projects.locations.netConnections.setIamPolicy",
    summary: "Replaces the IAM access control policy of a resource.",
  },
  {
    method: "POST",
    path: "/v1alpha/{resource}:testIamPermissions",
    operationId: "beyondcorp.projects.locations.netConnections.testIamPermissions",
    summary: "Returns the subset of permissions the caller holds on a resource.",
  },
];
