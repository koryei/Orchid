/**
 * Semantic MCP (Model Context Protocol) server surface for the Google
 * VMware Engine API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link VmwareEngineClient}.
 *
 * Untrusted tool arguments are screened by `assertSafeInput` before parsing
 * and every free-form field is bounded (length, depth, node budget, forbidden
 * prototype keys), so the schemas themselves cannot be used as a
 * denial-of-service amplifier.
 */
import { z } from "zod";
import { VmwareEngineClient } from "./client";
import { assertSafeInput } from "./security";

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
 * schema output, while the exported tool re-validates untrusted input after
 * screening it for oversized or prototype-polluting payloads.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: VmwareEngineClient): Promise<unknown> => {
      assertSafeInput(args);
      return config.handler(config.inputSchema.parse(args), client);
    },
  };
}

// ---- bounded, injection-resistant primitives ------------------------------

const MAX_TEXT = 8192;
const MAX_IDENTIFIER = 256;
const MAX_COLLECTION = 1000;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** True when the value is a bounded, safe-to-serialize JSON tree. */
function isSafePayload(value: unknown): boolean {
  try {
    assertSafeInput(value);
    return true;
  } catch {
    return false;
  }
}

/** A string of bounded length that cannot smuggle CR/LF or NUL bytes. */
function safeString(max: number = MAX_IDENTIFIER): z.ZodType<string> {
  return z
    .string()
    .max(max)
    .refine((value) => !CONTROL_CHARS.test(value), { message: "must not contain control characters" });
}

/** A map key: bounded, control-character free. */
function safeKey(): z.ZodType<string> {
  return z
    .string()
    .max(MAX_IDENTIFIER)
    .refine((value) => !CONTROL_CHARS.test(value), { message: "must not contain control characters" });
}

/** An arbitrary JSON value constrained by depth, node and size budgets. */
function safeJson(): z.ZodType<unknown> {
  return z.unknown().refine(isSafePayload, { message: "payload is too large, too deep or contains unsafe keys" });
}

/** An object with string keys and bounded JSON values. */
const jsonObject: z.ZodType<Record<string, unknown>> = z
  .record(safeKey(), safeJson())
  .refine(isSafePayload, { message: "object contains unsafe keys or exceeds the size budget" })
  .describe("Arbitrary JSON object");

// ---- shared parameter schemas ---------------------------------------------

const resourceName = z
  .string()
  .min(1)
  .max(512)
  .refine((value) => !CONTROL_CHARS.test(value), { message: "must not contain control characters" })
  .describe("Fully qualified resource name, e.g. projects/p/locations/us-central1/privateClouds/c");

const commonQuery = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: safeString(4096).optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  callback: safeString().optional().describe("JSONP callback name."),
  fields: safeString(1024).optional().describe("Selector for a partial response."),
  key: safeString(512).optional().describe("API key."),
  oauth_token: safeString(4096).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Indent the response."),
  quotaUser: safeString(40).optional().describe("Opaque quota identifier, up to 40 characters."),
  uploadType: safeString().optional().describe("Legacy upload protocol."),
  upload_protocol: safeString().optional().describe("Upload protocol."),
};

const pageQuery = {
  pageSize: z.number().int().positive().max(1000).optional().describe("Maximum results per page."),
  pageToken: safeString(4096).optional().describe("Token from a previous page response."),
};

const listQuery = {
  ...pageQuery,
  filter: safeString(1024).optional().describe("Filter expression (AIP-160)."),
  orderBy: safeString(256).optional().describe("Sort order, e.g. \"name desc\"."),
};

const mutationQuery = {
  requestId: safeString().optional().describe("Idempotency key; must be a UUID other than the zero UUID."),
};

const nodeTypeConfig = z
  .object({
    nodeCount: z.number().int().nonnegative().max(32).optional(),
    customCoreCount: z.number().int().nonnegative().max(1024).optional(),
  })
  .strict();

const clusterSchema = z
  .object({
    name: safeString(512).optional(),
    nodeTypeConfigs: z.record(safeKey(), nodeTypeConfig).optional(),
    stretchedClusterConfig: z
      .object({ preferredLocation: safeString(512), secondaryLocation: safeString(512) })
      .strict()
      .optional(),
  })
  .strict();

const vmwareEngineNetworkSchema = z
  .object({
    name: safeString(512).optional(),
    description: safeString(MAX_TEXT).optional(),
    etag: safeString(256).optional(),
    type: z.enum(["TYPE_UNSPECIFIED", "LEGACY", "STANDARD"]).optional(),
  })
  .strict();

const externalAddressSchema = z
  .object({
    description: safeString(MAX_TEXT).optional(),
    internalIp: safeString(64).optional(),
  })
  .strict();

const loggingServerSchema = z
  .object({
    hostname: safeString(253),
    port: z.number().int().min(1).max(65_535),
    protocol: z.enum(["PROTOCOL_UNSPECIFIED", "UDP", "TCP"]),
    sourceType: z.enum(["SOURCE_TYPE_UNSPECIFIED", "ESXI", "VCSA"]),
  })
  .strict();

const managementDnsZoneBindingSchema = z
  .object({
    description: safeString(MAX_TEXT).optional(),
    vpcNetwork: safeString(512).optional(),
    vmwareEngineNetwork: safeString(512).optional(),
  })
  .strict();

const networkPeeringSchema = z
  .object({
    description: safeString(MAX_TEXT).optional(),
    peerNetwork: safeString(512),
    peerNetworkType: z.enum([
      "PEER_NETWORK_TYPE_UNSPECIFIED",
      "STANDARD",
      "VMWARE_ENGINE_NETWORK",
      "PRIVATE_SERVICES_ACCESS",
      "NETAPP_CLOUD_VOLUMES",
      "THIRD_PARTY_SERVICE",
      "DELL_POWERSCALE",
    ]),
    vmwareEngineNetwork: safeString(512),
    exchangeSubnetRoutes: z.boolean().optional(),
    exportCustomRoutes: z.boolean().optional(),
    importCustomRoutes: z.boolean().optional(),
    exportCustomRoutesWithPublicIp: z.boolean().optional(),
    importCustomRoutesWithPublicIp: z.boolean().optional(),
    peerMtu: z.number().int().min(0).max(65_535).optional(),
  })
  .strict();

const networkServiceSchema = z.object({ enabled: z.boolean().optional() }).strict();

const networkPolicySchema = z
  .object({
    description: safeString(MAX_TEXT).optional(),
    vmwareEngineNetwork: safeString(512).optional(),
    edgeServicesCidr: safeString(64),
    internetAccess: networkServiceSchema.optional(),
    externalIp: networkServiceSchema.optional(),
  })
  .strict();

const ipRangeSchema = z
  .object({
    ipAddress: safeString(64).optional(),
    ipAddressRange: safeString(64).optional(),
    externalAddress: safeString(512).optional(),
  })
  .strict();

const portList = z.array(safeString(32)).max(MAX_COLLECTION);

const externalAccessRuleSchema = z
  .object({
    description: safeString(MAX_TEXT).optional(),
    priority: z.number().int().min(100).max(4096),
    action: z.enum(["ACTION_UNSPECIFIED", "ALLOW", "DENY"]),
    ipProtocol: safeString(16),
    sourceIpRanges: z.array(ipRangeSchema).max(MAX_COLLECTION).optional(),
    sourcePorts: portList.optional(),
    destinationIpRanges: z.array(ipRangeSchema).max(MAX_COLLECTION).optional(),
    destinationPorts: portList.optional(),
  })
  .strict();

const hcxActivationKeySchema = z.object({}).strict();

const privateCloudSchema = z
  .object({
    description: safeString(MAX_TEXT).optional(),
    type: z.enum(["STANDARD", "TIME_LIMITED", "STRETCHED"]).optional(),
    managementCluster: jsonObject.optional(),
    networkConfig: jsonObject,
  })
  .strict();

const privateConnectionSchema = z
  .object({
    description: safeString(MAX_TEXT).optional(),
    routingMode: z.enum(["ROUTING_MODE_UNSPECIFIED", "GLOBAL", "REGIONAL"]).optional(),
    serviceNetwork: safeString(512),
    vmwareEngineNetwork: safeString(512),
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
  .object({ user: safeString(320).optional(), serviceAccount: safeString(320).optional() })
  .strict();

const policyBindingSchema = z
  .object({
    role: safeString(256),
    members: z.array(safeString(320)).max(MAX_COLLECTION),
    condition: z
      .object({
        expression: safeString(MAX_TEXT),
        title: safeString(256).optional(),
        description: safeString(MAX_TEXT).optional(),
        location: safeString(256).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const policySchema = z
  .object({
    version: z.number().int().min(0).max(3).optional(),
    bindings: z.array(policyBindingSchema).max(MAX_COLLECTION).optional(),
    etag: safeString(256).optional(),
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
      .object({ name: resourceName, etag: safeString(256).optional(), requestId: safeString().optional(), ...commonQuery })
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
        updateMask: safeString(256).optional(),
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
      .object({ name: resourceName, filter: safeString(1024).optional(), ...pageQuery, ...commonQuery })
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
        body: z.object({ principal: principalSchema, requestId: safeString().optional() }).strict(),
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
        body: z.object({ requestId: safeString().optional() }).strict(),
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
        body: z.object({ principal: principalSchema, requestId: safeString().optional() }).strict(),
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
      .object({
        name: resourceName,
        body: z.object({ requestId: safeString().optional() }).strict(),
        ...commonQuery,
      })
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
        clusterId: safeString(63).optional(),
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
        externalAccessRuleId: safeString(63).optional(),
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
        externalAddressId: safeString(63).optional(),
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
        hcxActivationKeyId: safeString(63).optional(),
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
        loggingServerId: safeString(63).optional(),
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
        managementDnsZoneBindingId: safeString(63).optional(),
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
        networkPeeringId: safeString(63).optional(),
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
        networkPolicyId: safeString(63).optional(),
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
      .object({ parent: resourceName, filter: safeString(1024).optional(), ...pageQuery, ...commonQuery })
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
        privateCloudId: safeString(63).optional(),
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
        privateConnectionId: safeString(63).optional(),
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
        vmwareEngineNetworkId: safeString(63).optional(),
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
        body: z.object({ requestId: safeString().optional() }).strict(),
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
        body: z.object({ requestId: safeString().optional(), username: safeString(320).optional() }).strict(),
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
      .object({ privateCloud: resourceName, username: safeString(320).optional(), ...commonQuery })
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
        body: z.object({ policy: policySchema, updateMask: safeString(256).optional() }).strict(),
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
        body: z.object({ permissions: z.array(safeString(256)).max(MAX_COLLECTION).optional() }).strict(),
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
