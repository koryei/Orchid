/**
 * Semantic MCP server over the Network Security SDK: one strict, bounded tool
 * per OpenAPI operation, built from a compact table.
 */

import { z } from "zod";
import { NetworkSecurityClient } from "./client";
import { bind, type McpServer, type McpTool, type McpToolResult, SERVER_NAME, SERVER_VERSION } from "./mcp-kit";
import {
  BODY_SCHEMAS,
  listSchema,
  pageSchema,
  parentName,
  requestIdParam,
  resourceName,
  shortIdParam,
  updateMaskParam,
} from "./schemas";

export { MCP_LIMITS } from "./schemas";
export type { McpServer, McpTextContent, McpTool, McpToolResult } from "./mcp-kit";

const forceParam = z.boolean().optional().describe("Delete nested rules too");
const policyVersionParam = z.number().int().nonnegative().max(3).optional().describe("Maximum policy version to format");

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: NetworkSecurityClient): readonly McpTool[] {
  const page = z.object({ parent: parentName, ...pageSchema }).strict();
  const list = z.object({ parent: parentName, ...listSchema }).strict();
  const body = BODY_SCHEMAS;

  return [
    bind(client, "add_address_group_items", "networksecurity.projects.locations.addressGroups.addItems", z.object({ addressGroup: resourceName, body: body.items }).strict(), (c, i) => c.addAddressGroupItems(i.addressGroup, i.body)),
    bind(client, "clone_address_group_items", "networksecurity.projects.locations.addressGroups.cloneItems", z.object({ addressGroup: resourceName, body: body.cloneItems }).strict(), (c, i) => c.cloneAddressGroupItems(i.addressGroup, i.body)),
    bind(client, "list_address_group_references", "networksecurity.projects.locations.addressGroups.listReferences", z.object({ addressGroup: resourceName, ...pageSchema }).strict(), (c, i) => c.listAddressGroupReferences(i.addressGroup, i)),
    bind(client, "remove_address_group_items", "networksecurity.projects.locations.addressGroups.removeItems", z.object({ addressGroup: resourceName, body: body.items }).strict(), (c, i) => c.removeAddressGroupItems(i.addressGroup, i.body)),
    bind(client, "delete_url_list", "networksecurity.projects.locations.urlLists.delete", z.object({ name: resourceName, force: forceParam }).strict(), (c, i) => c.deleteUrlList(i.name, { force: i.force })),
    bind(client, "get_url_list", "networksecurity.projects.locations.urlLists.get", z.object({ name: resourceName }).strict(), (c, i) => c.getUrlList(i.name)),
    bind(client, "patch_url_list", "networksecurity.projects.locations.urlLists.patch", z.object({ name: resourceName, body: body.urlList, updateMask: updateMaskParam }).strict(), (c, i) => c.patchUrlList(i.name, i.body, { updateMask: i.updateMask })),
    bind(client, "list_locations", "networksecurity.projects.locations.list", z.object({ name: resourceName, ...listSchema }).strict(), (c, i) => c.listLocations(i.name, i)),
    bind(client, "list_operations", "networksecurity.projects.locations.operations.list", z.object({ name: resourceName, ...listSchema }).strict(), (c, i) => c.listOperations(i.name, i)),
    bind(client, "cancel_operation", "networksecurity.projects.locations.operations.cancel", z.object({ name: resourceName, body: body.cancelOperation.optional() }).strict(), (c, i) => c.cancelOperation(i.name, i.body ?? {})),
    bind(client, "list_address_groups", "networksecurity.projects.locations.addressGroups.list", page, (c, i) => c.listAddressGroups(i.parent, i)),
    bind(client, "create_address_group", "networksecurity.projects.locations.addressGroups.create", z.object({ parent: parentName, body: body.addressGroup, addressGroupId: shortIdParam, requestId: requestIdParam }).strict(), (c, i) => c.createAddressGroup(i.parent, i.body, { addressGroupId: i.addressGroupId, requestId: i.requestId })),
    bind(client, "list_authorization_policies", "networksecurity.projects.locations.authorizationPolicies.list", page, (c, i) => c.listAuthorizationPolicies(i.parent, i)),
    bind(client, "create_authorization_policy", "networksecurity.projects.locations.authorizationPolicies.create", z.object({ parent: parentName, body: body.authorizationPolicy, authorizationPolicyId: shortIdParam }).strict(), (c, i) => c.createAuthorizationPolicy(i.parent, i.body, { authorizationPolicyId: i.authorizationPolicyId })),
    bind(client, "list_client_tls_policies", "networksecurity.projects.locations.clientTlsPolicies.list", page, (c, i) => c.listClientTlsPolicies(i.parent, i)),
    bind(client, "create_client_tls_policy", "networksecurity.projects.locations.clientTlsPolicies.create", z.object({ parent: parentName, body: body.clientTlsPolicy, clientTlsPolicyId: shortIdParam }).strict(), (c, i) => c.createClientTlsPolicy(i.parent, i.body, { clientTlsPolicyId: i.clientTlsPolicyId })),
    bind(client, "list_firewall_endpoint_associations", "networksecurity.projects.locations.firewallEndpointAssociations.list", list, (c, i) => c.listFirewallEndpointAssociations(i.parent, i)),
    bind(client, "create_firewall_endpoint_association", "networksecurity.projects.locations.firewallEndpointAssociations.create", z.object({ parent: parentName, body: body.firewallEndpointAssociation, firewallEndpointAssociationId: shortIdParam, requestId: requestIdParam }).strict(), (c, i) => c.createFirewallEndpointAssociation(i.parent, i.body, { firewallEndpointAssociationId: i.firewallEndpointAssociationId, requestId: i.requestId })),
    bind(client, "list_firewall_endpoints", "networksecurity.organizations.locations.firewallEndpoints.list", list, (c, i) => c.listFirewallEndpoints(i.parent, i)),
    bind(client, "create_firewall_endpoint", "networksecurity.organizations.locations.firewallEndpoints.create", z.object({ parent: parentName, body: body.firewallEndpoint, firewallEndpointId: shortIdParam, requestId: requestIdParam }).strict(), (c, i) => c.createFirewallEndpoint(i.parent, i.body, { firewallEndpointId: i.firewallEndpointId, requestId: i.requestId })),
    bind(client, "list_gateway_security_policies", "networksecurity.projects.locations.gatewaySecurityPolicies.list", page, (c, i) => c.listGatewaySecurityPolicies(i.parent, i)),
    bind(client, "create_gateway_security_policy", "networksecurity.projects.locations.gatewaySecurityPolicies.create", z.object({ parent: parentName, body: body.gatewaySecurityPolicy, gatewaySecurityPolicyId: shortIdParam }).strict(), (c, i) => c.createGatewaySecurityPolicy(i.parent, i.body, { gatewaySecurityPolicyId: i.gatewaySecurityPolicyId })),
    bind(client, "list_gateway_security_policy_rules", "networksecurity.projects.locations.gatewaySecurityPolicies.rules.list", page, (c, i) => c.listGatewaySecurityPolicyRules(i.parent, i)),
    bind(client, "create_gateway_security_policy_rule", "networksecurity.projects.locations.gatewaySecurityPolicies.rules.create", z.object({ parent: parentName, body: body.gatewaySecurityPolicyRule, gatewaySecurityPolicyRuleId: shortIdParam }).strict(), (c, i) => c.createGatewaySecurityPolicyRule(i.parent, i.body, { gatewaySecurityPolicyRuleId: i.gatewaySecurityPolicyRuleId })),
    bind(client, "list_security_profile_groups", "networksecurity.organizations.locations.securityProfileGroups.list", page, (c, i) => c.listSecurityProfileGroups(i.parent, i)),
    bind(client, "create_security_profile_group", "networksecurity.organizations.locations.securityProfileGroups.create", z.object({ parent: parentName, body: body.securityProfileGroup, securityProfileGroupId: shortIdParam }).strict(), (c, i) => c.createSecurityProfileGroup(i.parent, i.body, { securityProfileGroupId: i.securityProfileGroupId })),
    bind(client, "list_security_profiles", "networksecurity.organizations.locations.securityProfiles.list", page, (c, i) => c.listSecurityProfiles(i.parent, i)),
    bind(client, "create_security_profile", "networksecurity.organizations.locations.securityProfiles.create", z.object({ parent: parentName, body: body.securityProfile, securityProfileId: shortIdParam }).strict(), (c, i) => c.createSecurityProfile(i.parent, i.body, { securityProfileId: i.securityProfileId })),
    bind(client, "list_server_tls_policies", "networksecurity.projects.locations.serverTlsPolicies.list", page, (c, i) => c.listServerTlsPolicies(i.parent, i)),
    bind(client, "create_server_tls_policy", "networksecurity.projects.locations.serverTlsPolicies.create", z.object({ parent: parentName, body: body.serverTlsPolicy, serverTlsPolicyId: shortIdParam }).strict(), (c, i) => c.createServerTlsPolicy(i.parent, i.body, { serverTlsPolicyId: i.serverTlsPolicyId })),
    bind(client, "list_tls_inspection_policies", "networksecurity.projects.locations.tlsInspectionPolicies.list", page, (c, i) => c.listTlsInspectionPolicies(i.parent, i)),
    bind(client, "create_tls_inspection_policy", "networksecurity.projects.locations.tlsInspectionPolicies.create", z.object({ parent: parentName, body: body.tlsInspectionPolicy, tlsInspectionPolicyId: shortIdParam }).strict(), (c, i) => c.createTlsInspectionPolicy(i.parent, i.body, { tlsInspectionPolicyId: i.tlsInspectionPolicyId })),
    bind(client, "list_url_lists", "networksecurity.projects.locations.urlLists.list", page, (c, i) => c.listUrlLists(i.parent, i)),
    bind(client, "create_url_list", "networksecurity.projects.locations.urlLists.create", z.object({ parent: parentName, body: body.urlList, urlListId: shortIdParam }).strict(), (c, i) => c.createUrlList(i.parent, i.body, { urlListId: i.urlListId })),
    bind(client, "get_iam_policy", "networksecurity.projects.locations.serverTlsPolicies.getIamPolicy", z.object({ resource: resourceName, requestedPolicyVersion: policyVersionParam }).strict(), (c, i) => c.getIamPolicy(i.resource, { requestedPolicyVersion: i.requestedPolicyVersion })),
    bind(client, "set_iam_policy", "networksecurity.projects.locations.serverTlsPolicies.setIamPolicy", z.object({ resource: resourceName, body: body.setIamPolicy }).strict(), (c, i) => c.setIamPolicy(i.resource, i.body)),
    bind(client, "test_iam_permissions", "networksecurity.projects.locations.serverTlsPolicies.testIamPermissions", z.object({ resource: resourceName, body: body.testIamPermissions }).strict(), (c, i) => c.testIamPermissions(i.resource, i.body)),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: NetworkSecurityClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () => tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input): Promise<McpToolResult> => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new NetworkSecurityClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new NetworkSecurityClient());
