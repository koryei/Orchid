/**
 * Semantic MCP (Model Context Protocol) server surface for the Google
 * VMware Engine API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link VmwareEngineClient}.
 */
import { z } from "zod";
import { VmwareEngineClient } from "./client";

/** A single MCP tool exposing one VMware Engine operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: VmwareEngineClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: VmwareEngineClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: VmwareEngineClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const resourceName = z
  .string()
  .min(1)
  .max(512)
  .describe("Fully qualified resource name, e.g. projects/p/locations/us-central1/privateClouds/c");

const commonQuery = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector for a partial response."),
  key: z.string().optional().describe("API key."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Indent the response."),
  quotaUser: z.string().optional().describe("Opaque quota identifier, up to 40 characters."),
  uploadType: z.string().optional().describe("Legacy upload protocol."),
  upload_protocol: z.string().optional().describe("Upload protocol."),
};

const pageQuery = {
  pageSize: z.number().int().positive().optional().describe("Maximum results per page."),
  pageToken: z.string().optional().describe("Token from a previous page response."),
};

const listQuery = {
  ...pageQuery,
  filter: z.string().optional().describe("Filter expression (AIP-160)."),
  orderBy: z.string().optional().describe("Sort order, e.g. \"name desc\"."),
};

const mutationQuery = {
  requestId: z
    .string()
    .optional()
    .describe("Idempotency key; must be a UUID other than the zero UUID."),
};

const region = z.string().min(1).max(64).describe("Region or zone id, e.g. us-central1-a");

const jsonObject = z.record(z.string(), z.unknown()).describe("Arbitrary JSON object");

const nodeTypeConfig = z
  .object({
    nodeCount: z.number().int().nonnegative().optional(),
    customCoreCount: z.number().int().nonnegative().optional(),
  })
  .strict();

const clusterSchema = z
  .object({
    name: z.string().optional(),
    nodeTypeConfigs: z.record(z.string(), nodeTypeConfig).optional(),
    stretchedClusterConfig: z
      .object({ preferredLocation: z.string(), secondaryLocation: z.string() })
      .strict()
      .optional(),
  })
  .strict();

const vmwareEngineNetworkSchema = z
  .object({
    name: z.string().optional(),
    description: z.string().optional(),
    etag: z.string().optional(),
    type: z.enum(["TYPE_UNSPECIFIED", "LEGACY", "STANDARD"]).optional(),
  })
  .strict();

const externalAddressSchema = z
  .object({
    description: z.string().optional(),
    internalIp: z.string().optional(),
  })
  .strict();

const loggingServerSchema = z
  .object({
    hostname: z.string(),
    port: z.number().int(),
    protocol: z.enum(["PROTOCOL_UNSPECIFIED", "UDP", "TCP"]),
    sourceType: z.enum(["SOURCE_TYPE_UNSPECIFIED", "ESXI", "VCSA"]),
  })
  .strict();

const managementDnsZoneBindingSchema = z
  .object({
    description: z.string().optional(),
    vpcNetwork: z.string().optional(),
    vmwareEngineNetwork: z.string().optional(),
  })
  .strict();

const networkPeeringSchema = z
  .object({
    description: z.string().optional(),
    peerNetwork: z.string(),
    peerNetworkType: z.enum([
      "PEER_NETWORK_TYPE_UNSPECIFIED",
      "STANDARD",
      "VMWARE_ENGINE_NETWORK",
      "PRIVATE_SERVICES_ACCESS",
      "NETAPP_CLOUD_VOLUMES",
      "THIRD_PARTY_SERVICE",
      "DELL_POWERSCALE",
    ]),
    vmwareEngineNetwork: z.string(),
    exchangeSubnetRoutes: z.boolean().optional(),
    exportCustomRoutes: z.boolean().optional(),
    importCustomRoutes: z.boolean().optional(),
    exportCustomRoutesWithPublicIp: z.boolean().optional(),
    importCustomRoutesWithPublicIp: z.boolean().optional(),
    peerMtu: z.number().int().optional(),
  })
  .strict();

const networkServiceSchema = z
  .object({ enabled: z.boolean().optional() })
  .strict();

const networkPolicySchema = z
  .object({
    description: z.string().optional(),
    vmwareEngineNetwork: z.string().optional(),
    edgeServicesCidr: z.string(),
    internetAccess: networkServiceSchema.optional(),
    externalIp: networkServiceSchema.optional(),
  })
  .strict();

const ipRangeSchema = z
  .object({
    ipAddress: z.string().optional(),
    ipAddressRange: z.string().optional(),
    externalAddress: z.string().optional(),
  })
  .strict();

const externalAccessRuleSchema = z
  .object({
    description: z.string().optional(),
    priority: z.number().int().min(100).max(4096),
    action: z.enum(["ACTION_UNSPECIFIED", "ALLOW", "DENY"]),
    ipProtocol: z.string(),
    sourceIpRanges: z.array(ipRangeSchema).optional(),
    sourcePorts: z.array(z.string()).optional(),
    destinationIpRanges: z.array(ipRangeSchema).optional(),
    destinationPorts: z.array(z.string()).optional(),
  })
  .strict();

const hcxActivationKeySchema = z.object({}).strict();

const privateCloudSchema = z
  .object({
    description: z.string().optional(),
    type: z.enum(["STANDARD", "TIME_LIMITED", "STRETCHED"]).optional(),
    managementCluster: jsonObject.optional(),
    networkConfig: jsonObject,
  })
  .strict();

const privateConnectionSchema = z
  .object({
    description: z.string().optional(),
    routingMode: z.enum(["ROUTING_MODE_UNSPECIFIED", "GLOBAL", "REGIONAL"]).optional(),
    serviceNetwork: z.string(),
    vmwareEngineNetwork: z.string(),
    type: z.enum([
      "TYPE_UNSPECIFIED",
      "PRIVATE_SERVICE_ACCESS",
      "NETAPP_CLOUD_VOLUMES",
      "DELL_POWERSCALE",
      "THIRD_PARTY_SERVICE",
    ]),
  })
  .strict();

const principalSchema = z
  .object({ user: z.string().optional(), serviceAccount: z.string().optional() })
  .strict();

const policyBindingSchema = z
  .object({
    role: z.string(),
    members: z.array(z.string()),
    condition: z
      .object({
        expression: z.string(),
        title: z.string().optional(),
        description: z.string().optional(),
        location: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const policySchema = z
  .object({
    version: z.number().int().optional(),
    bindings: z.array(policyBindingSchema).optional(),
    etag: z.string().optional(),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "vmware_engine_network_delete",
    description: "Deletes a VMware Engine network once nothing refers to it.",
    method: "DELETE",
    path: "/v1/{name}",
    inputSchema: z
      .object({ name: resourceName, etag: z.string().optional(), requestId: z.string().optional(), ...commonQuery })
      .strict(),
    handler: (input, client) => client.deleteVmwareEngineNetwork(input.name, input),
  }),
  defineTool({
    name: "vmware_engine_network_get",
    description: "Retrieves a VMware Engine network by resource name.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName, ...commonQuery }).strict(),
    handler: (input, client) => client.getVmwareEngineNetwork(input.name, input),
  }),
  defineTool({
    name: "vmware_engine_network_patch",
    description: "Modifies a VMware Engine network resource; only `description` is mutable.",
    method: "PATCH",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        name: resourceName,
        body: vmwareEngineNetworkSchema,
        updateMask: z.string().optional(),
        validateOnly: z.boolean().optional(),
        ...mutationQuery,
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) => client.patchVmwareEngineNetwork(input.name, input.body, input),
  }),
  defineTool({
    name: "locations_list",
    description: "Lists the Google Cloud locations supported by VMware Engine.",
    method: "GET",
    path: "/v1/{name}/locations",
    inputSchema: z.object({ name: resourceName, ...listQuery, ...commonQuery }).strict(),
    handler: (input, client) => client.listLocations(input.name, input),
  }),
  defineTool({
    name: "operations_list",
    description: "Lists long-running operations matching a standard filter.",
    method: "GET",
    path: "/v1/{name}/operations",
    inputSchema: z
      .object({ name: resourceName, filter: z.string().optional(), ...pageQuery, ...commonQuery })
      .strict(),
    handler: (input, client) => client.listOperations(input.name, input),
  }),
  defineTool({
    name: "dns_bind_permission_grant",
    description: "Grants a principal permission to bind the consumer DNS zone to the intranet VPC.",
    method: "POST",
    path: "/v1/{name}:grant",
    inputSchema: z
      .object({
        name: resourceName,
        body: z.object({ principal: principalSchema, requestId: z.string().optional() }).strict(),
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) => client.grantDnsBindPermission(input.name, input.body, input),
  }),
  defineTool({
    name: "management_dns_zone_binding_repair",
    description: "Retries creation of a management DNS zone binding stuck in a failed state.",
    method: "POST",
    path: "/v1/{name}:repair",
    inputSchema: z
      .object({
        name: resourceName,
        body: z.object({ requestId: z.string().optional() }).strict(),
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) => client.repairManagementDnsZoneBinding(input.name, input.body, input),
  }),
  defineTool({
    name: "dns_bind_permission_revoke",
    description: "Revokes a principal's permission to bind the consumer DNS zone.",
    method: "POST",
    path: "/v1/{name}:revoke",
    inputSchema: z
      .object({
        name: resourceName,
        body: z.object({ principal: principalSchema, requestId: z.string().optional() }).strict(),
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) => client.revokeDnsBindPermission(input.name, input.body, input),
  }),
  defineTool({
    name: "private_cloud_undelete",
    description: "Restores a private cloud that was scheduled for deletion.",
    method: "POST",
    path: "/v1/{name}:undelete",
    inputSchema: z
      .object({ name: resourceName, body: z.object({ requestId: z.string().optional() }).strict(), ...commonQuery })
      .strict(),
    handler: (input, client) => client.undeletePrivateCloud(input.name, input.body, input),
  }),
  defineTool({
    name: "network_policy_fetch_external_addresses",
    description: "Lists external IP addresses assigned to workload VMs in a network policy scope.",
    method: "GET",
    path: "/v1/{networkPolicy}:fetchExternalAddresses",
    inputSchema: z.object({ networkPolicy: resourceName, ...pageQuery, ...commonQuery }).strict(),
    handler: (input, client) => client.fetchNetworkPolicyExternalAddresses(input.networkPolicy, input),
  }),
  defineTool({
    name: "clusters_list",
    description: "Lists the clusters of a private cloud.",
    method: "GET",
    path: "/v1/{parent}/clusters",
    inputSchema: z.object({ parent: resourceName, ...listQuery, ...commonQuery }).strict(),
    handler: (input, client) => client.listClusters(input.parent, input),
  }),
  defineTool({
    name: "clusters_create",
    description: "Creates a cluster, adding nodes to a private cloud.",
    method: "POST",
    path: "/v1/{parent}/clusters",
    inputSchema: z
      .object({
        parent: resourceName,
        body: clusterSchema,
        clusterId: z.string().optional(),
        validateOnly: z.boolean().optional(),
        ...mutationQuery,
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) => client.createCluster(input.parent, input.body, input),
  }),
  defineTool({
    name: "external_access_rules_list",
    description: "Lists external access firewall rules of a network policy.",
    method: "GET",
    path: "/v1/{parent}/externalAccessRules",
    inputSchema: z.object({ parent: resourceName, ...listQuery, ...commonQuery }).strict(),
    handler: (input, client) => client.listExternalAccessRules(input.parent, input),
  }),
  defineTool({
    name: "external_access_rules_create",
    description: "Creates an external access rule in a network policy.",
    method: "POST",
    path: "/v1/{parent}/externalAccessRules",
    inputSchema: z
      .object({
        parent: resourceName,
        body: externalAccessRuleSchema,
        externalAccessRuleId: z.string().optional(),
        ...mutationQuery,
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) => client.createExternalAccessRule(input.parent, input.body, input),
  }),
  defineTool({
    name: "external_addresses_list",
    description: "Lists external IP addresses assigned to workload VMs in a private cloud.",
    method: "GET",
    path: "/v1/{parent}/externalAddresses",
    inputSchema: z.object({ parent: resourceName, ...listQuery, ...commonQuery }).strict(),
    handler: (input, client) => client.listExternalAddresses(input.parent, input),
  }),
  defineTool({
    name: "external_addresses_create",
    description: "Reserves a new external IP address in a private cloud.",
    method: "POST",
    path: "/v1/{parent}/externalAddresses",
    inputSchema: z
      .object({
        parent: resourceName,
        body: externalAddressSchema,
        externalAddressId: z.string().optional(),
        ...mutationQuery,
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) => client.createExternalAddress(input.parent, input.body, input),
  }),
  defineTool({
    name: "hcx_activation_keys_list",
    description: "Lists the HCX activation keys of a private cloud.",
    method: "GET",
    path: "/v1/{parent}/hcxActivationKeys",
    inputSchema: z.object({ parent: resourceName, ...pageQuery, ...commonQuery }).strict(),
    handler: (input, client) => client.listHcxActivationKeys(input.parent, input),
  }),
  defineTool({
    name: "hcx_activation_keys_create",
    description: "Creates a new HCX activation key in a private cloud.",
    method: "POST",
    path: "/v1/{parent}/hcxActivationKeys",
    inputSchema: z
      .object({
        parent: resourceName,
        body: hcxActivationKeySchema,
        hcxActivationKeyId: z.string().optional(),
        ...mutationQuery,
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) => client.createHcxActivationKey(input.parent, input.body, input),
  }),
  defineTool({
    name: "logging_servers_list",
    description: "Lists the logging servers configured for a private cloud.",
    method: "GET",
    path: "/v1/{parent}/loggingServers",
    inputSchema: z.object({ parent: resourceName, ...listQuery, ...commonQuery }).strict(),
    handler: (input, client) => client.listLoggingServers(input.parent, input),
  }),
  defineTool({
    name: "logging_servers_create",
    description: "Creates a logging server that receives vCenter or ESXi logs.",
    method: "POST",
    path: "/v1/{parent}/loggingServers",
    inputSchema: z
      .object({
        parent: resourceName,
        body: loggingServerSchema,
        loggingServerId: z.string().optional(),
        ...mutationQuery,
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) => client.createLoggingServer(input.parent, input.body, input),
  }),
  defineTool({
    name: "management_dns_zone_bindings_list",
    description: "Lists consumer VPCs bound to the management DNS zone of a private cloud.",
    method: "GET",
    path: "/v1/{parent}/managementDnsZoneBindings",
    inputSchema: z.object({ parent: resourceName, ...listQuery, ...commonQuery }).strict(),
    handler: (input, client) => client.listManagementDnsZoneBindings(input.parent, input),
  }),
  defineTool({
    name: "management_dns_zone_bindings_create",
    description: "Binds a consumer VPC network to the management DNS zone of a private cloud.",
    method: "POST",
    path: "/v1/{parent}/managementDnsZoneBindings",
    inputSchema: z
      .object({
        parent: resourceName,
        body: managementDnsZoneBindingSchema,
        managementDnsZoneBindingId: z.string().optional(),
        ...mutationQuery,
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) => client.createManagementDnsZoneBinding(input.parent, input.body, input),
  }),
  defineTool({
    name: "network_peerings_list",
    description: "Lists the network peerings of a project's global location.",
    method: "GET",
    path: "/v1/{parent}/networkPeerings",
    inputSchema: z.object({ parent: resourceName, ...listQuery, ...commonQuery }).strict(),
    handler: (input, client) => client.listNetworkPeerings(input.parent, input),
  }),
  defineTool({
    name: "network_peerings_create",
    description: "Creates a peering between a peer network and the VMware Engine network.",
    method: "POST",
    path: "/v1/{parent}/networkPeerings",
    inputSchema: z
      .object({
        parent: resourceName,
        body: networkPeeringSchema,
        networkPeeringId: z.string().optional(),
        ...mutationQuery,
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) => client.createNetworkPeering(input.parent, input.body, input),
  }),
  defineTool({
    name: "network_policies_list",
    description: "Lists the network policies of a project and location.",
    method: "GET",
    path: "/v1/{parent}/networkPolicies",
    inputSchema: z.object({ parent: resourceName, ...listQuery, ...commonQuery }).strict(),
    handler: (input, client) => client.listNetworkPolicies(input.parent, input),
  }),
  defineTool({
    name: "network_policies_create",
    description: "Creates a network policy controlling internet and external IP access.",
    method: "POST",
    path: "/v1/{parent}/networkPolicies",
    inputSchema: z
      .object({
        parent: resourceName,
        body: networkPolicySchema,
        networkPolicyId: z.string().optional(),
        ...mutationQuery,
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) => client.createNetworkPolicy(input.parent, input.body, input),
  }),
  defineTool({
    name: "node_types_list",
    description: "Lists the node types available in a location.",
    method: "GET",
    path: "/v1/{parent}/nodeTypes",
    inputSchema: z
      .object({ parent: resourceName, filter: z.string().optional(), ...pageQuery, ...commonQuery })
      .strict(),
    handler: (input, client) => client.listNodeTypes(input.parent, input),
  }),
  defineTool({
    name: "nodes_list",
    description: "Lists the nodes of a cluster.",
    method: "GET",
    path: "/v1/{parent}/nodes",
    inputSchema: z.object({ parent: resourceName, ...pageQuery, ...commonQuery }).strict(),
    handler: (input, client) => client.listNodes(input.parent, input),
  }),
  defineTool({
    name: "peering_routes_list",
    description: "Lists the routes exchanged over a private connection peering.",
    method: "GET",
    path: "/v1/{parent}/peeringRoutes",
    inputSchema: z.object({ parent: resourceName, ...pageQuery, ...commonQuery }).strict(),
    handler: (input, client) => client.listPeeringRoutes(input.parent, input),
  }),
  defineTool({
    name: "private_clouds_list",
    description: "Lists the private clouds of a project and location.",
    method: "GET",
    path: "/v1/{parent}/privateClouds",
    inputSchema: z.object({ parent: resourceName, ...listQuery, ...commonQuery }).strict(),
    handler: (input, client) => client.listPrivateClouds(input.parent, input),
  }),
  defineTool({
    name: "private_clouds_create",
    description: "Creates a private cloud, including its management cluster.",
    method: "POST",
    path: "/v1/{parent}/privateClouds",
    inputSchema: z
      .object({
        parent: resourceName,
        body: privateCloudSchema,
        privateCloudId: z.string().optional(),
        validateOnly: z.boolean().optional(),
        ...mutationQuery,
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) => client.createPrivateCloud(input.parent, input.body, input),
  }),
  defineTool({
    name: "private_connections_list",
    description: "Lists the private connections of a project and location.",
    method: "GET",
    path: "/v1/{parent}/privateConnections",
    inputSchema: z.object({ parent: resourceName, ...listQuery, ...commonQuery }).strict(),
    handler: (input, client) => client.listPrivateConnections(input.parent, input),
  }),
  defineTool({
    name: "private_connections_create",
    description: "Creates a private connection for accessing private clouds.",
    method: "POST",
    path: "/v1/{parent}/privateConnections",
    inputSchema: z
      .object({
        parent: resourceName,
        body: privateConnectionSchema,
        privateConnectionId: z.string().optional(),
        ...mutationQuery,
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) => client.createPrivateConnection(input.parent, input.body, input),
  }),
  defineTool({
    name: "subnets_list",
    description: "Lists the subnets of a private cloud.",
    method: "GET",
    path: "/v1/{parent}/subnets",
    inputSchema: z.object({ parent: resourceName, ...pageQuery, ...commonQuery }).strict(),
    handler: (input, client) => client.listSubnets(input.parent, input),
  }),
  defineTool({
    name: "vmware_engine_networks_list",
    description: "Lists the VMware Engine networks of a project and location.",
    method: "GET",
    path: "/v1/{parent}/vmwareEngineNetworks",
    inputSchema: z.object({ parent: resourceName, ...listQuery, ...commonQuery }).strict(),
    handler: (input, client) => client.listVmwareEngineNetworks(input.parent, input),
  }),
  defineTool({
    name: "vmware_engine_networks_create",
    description: "Creates a VMware Engine network usable by private clouds.",
    method: "POST",
    path: "/v1/{parent}/vmwareEngineNetworks",
    inputSchema: z
      .object({
        parent: resourceName,
        body: vmwareEngineNetworkSchema,
        vmwareEngineNetworkId: z.string().optional(),
        ...mutationQuery,
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) => client.createVmwareEngineNetwork(input.parent, input.body, input),
  }),
  defineTool({
    name: "private_cloud_reset_nsx_credentials",
    description: "Resets the credentials of the NSX appliance of a private cloud.",
    method: "POST",
    path: "/v1/{privateCloud}:resetNsxCredentials",
    inputSchema: z
      .object({
        privateCloud: resourceName,
        body: z.object({ requestId: z.string().optional() }).strict(),
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) => client.resetNsxCredentials(input.privateCloud, input.body, input),
  }),
  defineTool({
    name: "private_cloud_reset_vcenter_credentials",
    description: "Resets the credentials of the vCenter appliance of a private cloud.",
    method: "POST",
    path: "/v1/{privateCloud}:resetVcenterCredentials",
    inputSchema: z
      .object({
        privateCloud: resourceName,
        body: z.object({ requestId: z.string().optional(), username: z.string().optional() }).strict(),
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) => client.resetVcenterCredentials(input.privateCloud, input.body, input),
  }),
  defineTool({
    name: "private_cloud_show_nsx_credentials",
    description: "Shows the credentials of the NSX appliance of a private cloud.",
    method: "GET",
    path: "/v1/{privateCloud}:showNsxCredentials",
    inputSchema: z.object({ privateCloud: resourceName, ...commonQuery }).strict(),
    handler: (input, client) => client.showNsxCredentials(input.privateCloud, input),
  }),
  defineTool({
    name: "private_cloud_show_vcenter_credentials",
    description: "Shows the credentials of the vCenter appliance of a private cloud.",
    method: "GET",
    path: "/v1/{privateCloud}:showVcenterCredentials",
    inputSchema: z
      .object({ privateCloud: resourceName, username: z.string().optional(), ...commonQuery })
      .strict(),
    handler: (input, client) => client.showVcenterCredentials(input.privateCloud, input),
  }),
  defineTool({
    name: "iam_policy_get",
    description: "Gets the IAM access control policy of a resource.",
    method: "GET",
    path: "/v1/{resource}:getIamPolicy",
    inputSchema: z
      .object({
        resource: resourceName,
        "options.requestedPolicyVersion": z.number().int().min(0).max(3).optional(),
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) => client.getIamPolicy(input.resource, input),
  }),
  defineTool({
    name: "iam_policy_set",
    description: "Replaces the IAM access control policy of a resource.",
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    inputSchema: z
      .object({
        resource: resourceName,
        body: z.object({ policy: policySchema, updateMask: z.string().optional() }).strict(),
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) => client.setIamPolicy(input.resource, input.body, input),
  }),
  defineTool({
    name: "iam_permissions_test",
    description: "Tests which of the requested permissions the caller holds on a resource.",
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    inputSchema: z
      .object({
        resource: resourceName,
        body: z.object({ permissions: z.array(z.string()).optional() }).strict(),
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) => client.testIamPermissions(input.resource, input.body, input),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: VmwareEngineClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
