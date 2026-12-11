/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure Network
 * management API (virtualNetworks, api-version 2019-02-01).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link AzureNetworkClient}.
 *
 * Untrusted arguments pass through {@link assertSafeInput} (prototype-pollution
 * keys, depth/node budgets, oversized strings) before Zod validation, and every
 * string field is length-capped with linear-time patterns only, so hostile
 * payloads cannot trigger ReDoS or a deep-nesting stack overflow.
 */
import { z } from "zod";
import { AzureNetworkClient } from "./client";
import { assertSafeInput } from "./guard";

/** A single MCP tool exposing one Azure management operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: AzureNetworkClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: AzureNetworkClient) => Promise<unknown>;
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
    handler: (args: unknown, client: AzureNetworkClient): Promise<unknown> => {
      assertSafeInput(args);
      return config.handler(config.inputSchema.parse(args), client);
    },
  };
}

// ---- shared parameter schemas --------------------------------------------

/** ARM resource name: letters, digits, dots, underscores, hyphens, parentheses. */
const ARM_NAME_PATTERN = /^[A-Za-z0-9._()-]+$/;

const subscriptionId = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9._-]+$/)
  .describe("Azure subscription id; defaults to the client configuration");

const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .regex(ARM_NAME_PATTERN)
  .describe("Name of the resource group holding the virtual network");

const virtualNetworkName = z
  .string()
  .min(1)
  .max(64)
  .regex(ARM_NAME_PATTERN)
  .describe("Name of the virtual network");

const subnetName = z.string().min(1).max(80).regex(ARM_NAME_PATTERN).describe("Name of the subnet");

const virtualNetworkPeeringName = z
  .string()
  .min(1)
  .max(80)
  .regex(ARM_NAME_PATTERN)
  .describe("Name of the virtual network peering");

const apiVersion = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}(-preview)?$/)
  .describe("Client API version, e.g. 2019-02-01; defaults to the client configuration");

const expand = z.string().min(1).max(256).describe("Expands referenced resources");

const ipAddress = z.string().min(1).max(64).describe("The private IP address to be verified");

const subscriptionField = { subscriptionId: subscriptionId.optional() };
const versionField = { apiVersion: apiVersion.optional() };
const commonFields = { ...subscriptionField, ...versionField };

/** Maximum number of entries accepted in a free-form tags record. */
const MAX_TAG_ENTRIES = 64;
/** Maximum length of a single tag key or value. */
const MAX_TAG_LENGTH = 256;

const tags = z
  .record(
    z.string().max(MAX_TAG_LENGTH),
    z.string().max(MAX_TAG_LENGTH)
  )
  .refine((value) => Object.keys(value).length <= MAX_TAG_ENTRIES, {
    message: `A tags object accepts at most ${MAX_TAG_ENTRIES} entries`,
  })
  .refine((value) => Object.keys(value).every((key) => key !== "__proto__" && key !== "constructor" && key !== "prototype"), {
    message: "Tag keys must not be prototype-mutating names",
  })
  .describe("Resource tags as string key/value pairs");

/**
 * Reference to an ARM resource whose shape lives in another Azure document
 * (interface endpoint, route table, network security group, ...). The `id`
 * field is modelled; any additional ARM members pass through untouched.
 */
const armResourceRef = z
  .object({ id: z.string().max(2048).optional().describe("Resource ID") })
  .catchall(z.unknown())
  .describe("Reference to an ARM resource defined in another Azure document");

const addressSpace = z
  .object({
    addressPrefixes: z
      .array(z.string().max(128))
      .max(64)
      .optional()
      .describe("A list of address blocks reserved for this virtual network in CIDR notation"),
  })
  .strict()
  .describe("AddressSpace contains an array of IP address ranges used by subnets of the virtual network");

const dhcpOptions = z
  .object({
    dnsServers: z.array(z.string().max(256)).max(32).optional().describe("The list of DNS servers IP addresses"),
  })
  .strict()
  .describe("DHCP options available to VMs deployed in the virtual network");

const serviceDelegationProperties = z
  .object({
    actions: z.array(z.string().max(256)).max(64).optional().describe("Actions permitted to the service upon delegation"),
    provisioningState: z.string().max(64).optional().describe("The provisioning state of the resource"),
    serviceName: z
      .string()
      .max(256)
      .optional()
      .describe("The name of the service to whom the subnet should be delegated (e.g. Microsoft.Sql/servers)"),
  })
  .strict();

const delegation = z
  .object({
    id: z.string().max(2048).optional().describe("Resource ID"),
    etag: z.string().max(256).optional().describe("A unique read-only string that changes whenever the resource is updated"),
    name: z.string().max(256).optional().describe("The name of the resource that is unique within a subnet"),
    properties: serviceDelegationProperties.optional(),
  })
  .strict()
  .describe("Details the service to which the subnet is delegated");

const serviceEndpointProperties = z
  .object({
    locations: z.array(z.string().max(128)).max(64).optional().describe("A list of locations"),
    provisioningState: z.string().max(64).optional().describe("The provisioning state of the resource"),
    service: z.string().max(256).optional().describe("The type of the endpoint service"),
  })
  .strict();

const subnetProperties = z
  .object({
    addressPrefix: z.string().max(128).optional().describe("The address prefix for the subnet"),
    addressPrefixes: z.array(z.string().max(128)).max(64).optional().describe("List of address prefixes for the subnet"),
    delegations: z.array(delegation).max(64).optional().describe("An array of references to the delegations on the subnet"),
    interfaceEndpoints: z.array(armResourceRef).max(64).optional(),
    ipConfigurationProfiles: z.array(armResourceRef).max(64).optional(),
    ipConfigurations: z.array(armResourceRef).max(64).optional(),
    natGateway: armResourceRef.optional(),
    networkSecurityGroup: armResourceRef.optional(),
    provisioningState: z.string().max(64).optional().describe("The provisioning state of the resource"),
    purpose: z.string().max(256).optional().describe("A read-only string identifying the intention of use for this subnet"),
    resourceNavigationLinks: z.array(armResourceRef).max(64).optional(),
    routeTable: armResourceRef.optional(),
    serviceAssociationLinks: z.array(armResourceRef).max(64).optional(),
    serviceEndpointPolicies: z.array(armResourceRef).max(64).optional(),
    serviceEndpoints: z.array(serviceEndpointProperties).max(64).optional().describe("An array of service endpoints"),
  })
  .strict()
  .describe("Properties of the subnet");

const subnetBody = z
  .object({
    id: z.string().max(2048).optional().describe("Resource ID"),
    etag: z.string().max(256).optional(),
    name: z.string().max(256).optional(),
    properties: subnetProperties.optional(),
  })
  .strict()
  .describe("Subnet in a virtual network resource");

const peeringProperties = z
  .object({
    allowForwardedTraffic: z.boolean().optional().describe("Whether forwarded traffic from local VMs is allowed"),
    allowGatewayTransit: z.boolean().optional().describe("Whether gateway links can be used in the remote network"),
    allowVirtualNetworkAccess: z.boolean().optional().describe("Whether local VMs may reach remote VMs"),
    peeringState: z
      .enum(["Initiated", "Connected", "Disconnected"])
      .optional()
      .describe("The status of the virtual network peering"),
    provisioningState: z.string().max(64).optional().describe("The provisioning state of the resource"),
    remoteAddressSpace: addressSpace.optional(),
    remoteVirtualNetwork: armResourceRef.optional(),
    useRemoteGateways: z.boolean().optional().describe("Whether remote gateways can be used on this network"),
  })
  .strict()
  .describe("Properties of the virtual network peering");

const peeringBody = z
  .object({
    id: z.string().max(2048).optional().describe("Resource ID"),
    etag: z.string().max(256).optional(),
    name: z.string().max(256).optional(),
    properties: peeringProperties.optional(),
  })
  .strict()
  .describe("Peerings in a virtual network resource");

const virtualNetworkProperties = z
  .object({
    addressSpace: addressSpace.optional(),
    ddosProtectionPlan: armResourceRef.optional(),
    dhcpOptions: dhcpOptions.optional(),
    enableDdosProtection: z.boolean().optional().describe("Indicates if DDoS protection is enabled"),
    enableVmProtection: z.boolean().optional().describe("Indicates if VM protection is enabled"),
    provisioningState: z.string().max(64).optional().describe("The provisioning state of the resource"),
    resourceGuid: z.string().max(128).optional().describe("The resourceGuid property of the virtual network"),
    subnets: z.array(subnetBody).max(64).optional().describe("A list of subnets in the virtual network"),
    virtualNetworkPeerings: z.array(peeringBody).max(64).optional().describe("A list of peerings in the virtual network"),
  })
  .strict()
  .describe("Properties of the virtual network");

const virtualNetworkBody = z
  .object({
    id: z.string().max(2048).optional().describe("Resource ID"),
    location: z.string().max(128).optional().describe("Resource location"),
    name: z.string().max(256).optional().describe("Resource name"),
    type: z.string().max(256).optional().describe("Resource type"),
    tags: tags.optional(),
    etag: z.string().max(256).optional().describe("A unique read-only string that changes whenever the resource is updated"),
    properties: virtualNetworkProperties.optional(),
  })
  .strict()
  .describe("Virtual Network resource");

const tagsObject = z
  .object({ tags: tags.optional() })
  .strict()
  .describe("Tags object for patch operations");

const intentPolicyConfiguration = z
  .object({
    networkIntentPolicyName: z
      .string()
      .max(256)
      .optional()
      .describe("The name of the Network Intent Policy for storing in the target subscription"),
    sourceNetworkIntentPolicy: z
      .object({
        id: z.string().max(2048).optional(),
        location: z.string().max(128).optional(),
        name: z.string().max(256).optional(),
        tags: tags.optional(),
        type: z.string().max(256).optional(),
        etag: z.string().max(256).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const prepareNetworkPoliciesRequest = z
  .object({
    networkIntentPolicyConfigurations: z
      .array(intentPolicyConfiguration)
      .max(32)
      .optional()
      .describe("A list of NetworkIntentPolicyConfiguration"),
    resourceGroupName: z
      .string()
      .max(90)
      .optional()
      .describe("The resource group where the Network Intent Policy will be stored"),
    serviceName: z.string().max(256).optional().describe("The name of the service the subnet is prepared for"),
  })
  .strict()
  .describe("Details of PrepareNetworkPolicies for a subnet");

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "list_all_virtual_networks",
    description: "Gets all virtual networks in a subscription.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks",
    inputSchema: z.object({ ...commonFields }).strict(),
    handler: (input, client) => client.listAllVirtualNetworks(input),
  }),
  defineTool({
    name: "list_virtual_networks",
    description: "Gets all virtual networks in a resource group.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks",
    inputSchema: z.object({ resourceGroupName, ...commonFields }).strict(),
    handler: (input, client) => client.listVirtualNetworks(input.resourceGroupName, input),
  }),
  defineTool({
    name: "get_virtual_network",
    description: "Gets the specified virtual network by resource group, optionally expanding referenced resources.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
    inputSchema: z.object({ resourceGroupName, virtualNetworkName, expand: expand.optional(), ...commonFields }).strict(),
    handler: (input, client) => client.getVirtualNetwork(input.resourceGroupName, input.virtualNetworkName, input),
  }),
  defineTool({
    name: "create_or_update_virtual_network",
    description: "Creates or updates a virtual network in the specified resource group.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
    inputSchema: z.object({ resourceGroupName, virtualNetworkName, body: virtualNetworkBody, ...commonFields }).strict(),
    handler: (input, client) =>
      client.createOrUpdateVirtualNetwork(input.resourceGroupName, input.virtualNetworkName, input.body, input),
  }),
  defineTool({
    name: "update_virtual_network_tags",
    description: "Updates the tags of a virtual network.",
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
    inputSchema: z.object({ resourceGroupName, virtualNetworkName, body: tagsObject, ...commonFields }).strict(),
    handler: (input, client) =>
      client.updateVirtualNetworkTags(input.resourceGroupName, input.virtualNetworkName, input.body, input),
  }),
  defineTool({
    name: "delete_virtual_network",
    description: "Deletes the specified virtual network and all of its subnets and peerings.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
    inputSchema: z.object({ resourceGroupName, virtualNetworkName, ...commonFields }).strict(),
    handler: (input, client) =>
      client.deleteVirtualNetwork(input.resourceGroupName, input.virtualNetworkName, input),
  }),
  defineTool({
    name: "check_ip_address_availability",
    description: "Checks whether a private IP address is available for use inside a virtual network.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability",
    inputSchema: z.object({ resourceGroupName, virtualNetworkName, ipAddress, ...commonFields }).strict(),
    handler: (input, client) =>
      client.checkIpAddressAvailability(
        input.resourceGroupName,
        input.virtualNetworkName,
        input.ipAddress,
        input
      ),
  }),
  defineTool({
    name: "list_virtual_network_usage",
    description: "Lists usage statistics of the subnets in a virtual network.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/usages",
    inputSchema: z.object({ resourceGroupName, virtualNetworkName, ...commonFields }).strict(),
    handler: (input, client) =>
      client.listVirtualNetworkUsage(input.resourceGroupName, input.virtualNetworkName, input),
  }),
  defineTool({
    name: "list_subnets",
    description: "Gets all subnets in a virtual network.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets",
    inputSchema: z.object({ resourceGroupName, virtualNetworkName, ...commonFields }).strict(),
    handler: (input, client) => client.listSubnets(input.resourceGroupName, input.virtualNetworkName, input),
  }),
  defineTool({
    name: "get_subnet",
    description: "Gets the specified subnet by virtual network and resource group.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
    inputSchema: z
      .object({ resourceGroupName, virtualNetworkName, subnetName, expand: expand.optional(), ...commonFields })
      .strict(),
    handler: (input, client) =>
      client.getSubnet(input.resourceGroupName, input.virtualNetworkName, input.subnetName, input),
  }),
  defineTool({
    name: "create_or_update_subnet",
    description: "Creates or updates a subnet in the specified virtual network.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
    inputSchema: z
      .object({ resourceGroupName, virtualNetworkName, subnetName, body: subnetBody, ...commonFields })
      .strict(),
    handler: (input, client) =>
      client.createOrUpdateSubnet(
        input.resourceGroupName,
        input.virtualNetworkName,
        input.subnetName,
        input.body,
        input
      ),
  }),
  defineTool({
    name: "delete_subnet",
    description: "Deletes the specified subnet from a virtual network.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
    inputSchema: z.object({ resourceGroupName, virtualNetworkName, subnetName, ...commonFields }).strict(),
    handler: (input, client) =>
      client.deleteSubnet(input.resourceGroupName, input.virtualNetworkName, input.subnetName, input),
  }),
  defineTool({
    name: "prepare_network_policies",
    description: "Prepares a subnet by applying network intent policies.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}/PrepareNetworkPolicies",
    inputSchema: z
      .object({
        resourceGroupName,
        virtualNetworkName,
        subnetName,
        body: prepareNetworkPoliciesRequest,
        ...commonFields,
      })
      .strict(),
    handler: (input, client) =>
      client.prepareNetworkPolicies(
        input.resourceGroupName,
        input.virtualNetworkName,
        input.subnetName,
        input.body,
        input
      ),
  }),
  defineTool({
    name: "get_resource_navigation_links",
    description: "Gets a list of resource navigation links for a subnet.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}/ResourceNavigationLinks",
    inputSchema: z.object({ resourceGroupName, virtualNetworkName, subnetName, ...commonFields }).strict(),
    handler: (input, client) =>
      client.getResourceNavigationLinks(
        input.resourceGroupName,
        input.virtualNetworkName,
        input.subnetName,
        input
      ),
  }),
  defineTool({
    name: "get_service_association_links",
    description: "Gets a list of service association links for a subnet.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}/ServiceAssociationLinks",
    inputSchema: z.object({ resourceGroupName, virtualNetworkName, subnetName, ...commonFields }).strict(),
    handler: (input, client) =>
      client.getServiceAssociationLinks(
        input.resourceGroupName,
        input.virtualNetworkName,
        input.subnetName,
        input
      ),
  }),
  defineTool({
    name: "list_virtual_network_peerings",
    description: "Gets all virtual network peerings in a virtual network.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings",
    inputSchema: z.object({ resourceGroupName, virtualNetworkName, ...commonFields }).strict(),
    handler: (input, client) =>
      client.listVirtualNetworkPeerings(input.resourceGroupName, input.virtualNetworkName, input),
  }),
  defineTool({
    name: "get_virtual_network_peering",
    description: "Gets the specified virtual network peering.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
    inputSchema: z
      .object({ resourceGroupName, virtualNetworkName, virtualNetworkPeeringName, ...commonFields })
      .strict(),
    handler: (input, client) =>
      client.getVirtualNetworkPeering(
        input.resourceGroupName,
        input.virtualNetworkName,
        input.virtualNetworkPeeringName,
        input
      ),
  }),
  defineTool({
    name: "create_or_update_virtual_network_peering",
    description: "Creates or updates a peering in the specified virtual network.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
    inputSchema: z
      .object({
        resourceGroupName,
        virtualNetworkName,
        virtualNetworkPeeringName,
        body: peeringBody,
        ...commonFields,
      })
      .strict(),
    handler: (input, client) =>
      client.createOrUpdateVirtualNetworkPeering(
        input.resourceGroupName,
        input.virtualNetworkName,
        input.virtualNetworkPeeringName,
        input.body,
        input
      ),
  }),
  defineTool({
    name: "delete_virtual_network_peering",
    description: "Deletes the specified virtual network peering.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
    inputSchema: z
      .object({ resourceGroupName, virtualNetworkName, virtualNetworkPeeringName, ...commonFields })
      .strict(),
    handler: (input, client) =>
      client.deleteVirtualNetworkPeering(
        input.resourceGroupName,
        input.virtualNetworkName,
        input.virtualNetworkPeeringName,
        input
      ),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(
  name: string,
  args: unknown,
  client: AzureNetworkClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
