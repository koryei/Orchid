import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type IPAddressAvailabilityResult,
  type ResourceNavigationLinksListResult,
  type ServiceAssociationLinksListResult,
  type Subnet,
  type SubnetListResult,
  type TagsObject,
  type VirtualNetwork,
  type VirtualNetworkListResult,
  type VirtualNetworkListUsageResult,
  type VirtualNetworkPeering,
  type VirtualNetworkPeeringListResult,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Virtual Network API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetwork-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const VNETS_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks";
const VNET_PATH = `${VNETS_PATH}/{virtualNetworkName}`;
const SUBNETS_PATH = `${VNET_PATH}/subnets`;
const SUBNET_PATH = `${SUBNETS_PATH}/{subnetName}`;
const PEERINGS_PATH = `${VNET_PATH}/virtualNetworkPeerings`;
const PEERING_PATH = `${PEERINGS_PATH}/{virtualNetworkPeeringName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-08-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const virtualNetworkNameSchema = z.string().min(1).describe("The name of the virtual network");

const subnetNameSchema = z.string().min(1).describe("The name of the subnet");

const peeringNameSchema = z.string().min(1).describe("The name of the virtual network peering");

const expandSchema = z.string().min(1).optional().describe("Expands referenced resources");

const tagsSchema = z
  .record(z.string())
  .optional()
  .describe("Resource tags as a string map");

const ipAddressSchema = z
  .string()
  .min(1)
  .describe("The private IP address to be verified");

const subnetBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        addressPrefix: z.string().optional(),
        addressPrefixes: z.array(z.string()).optional(),
        privateEndpointNetworkPolicies: z.string().optional(),
        privateLinkServiceNetworkPolicies: z.string().optional(),
        serviceEndpoints: z
          .array(
            z.object({
              locations: z.array(z.string()).optional(),
              service: z.string().optional(),
            })
          )
          .optional(),
        delegations: z
          .array(
            z.object({
              id: z.string().optional(),
              name: z.string().optional(),
              properties: z
                .object({
                  actions: z.array(z.string()).optional(),
                  serviceName: z.string().optional(),
                })
                .optional(),
            })
          )
          .optional(),
      })
      .optional(),
  })
  .describe("Subnet resource to create or update");

const vnetBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    etag: z.string().optional(),
    tags: tagsSchema,
    properties: z
      .object({
        addressSpace: z.object({ addressPrefixes: z.array(z.string()).optional() }).optional(),
        dhcpOptions: z.object({ dnsServers: z.array(z.string()).optional() }).optional(),
        enableDdosProtection: z.boolean().optional(),
        enableVmProtection: z.boolean().optional(),
        bgpCommunities: z
          .object({ virtualNetworkCommunity: z.string() })
          .optional(),
        subnets: z.array(z.record(z.unknown())).optional(),
        virtualNetworkPeerings: z.array(z.record(z.unknown())).optional(),
      })
      .optional(),
  })
  .describe("Virtual network resource to create or update");

const peeringBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        allowForwardedTraffic: z.boolean().optional(),
        allowGatewayTransit: z.boolean().optional(),
        allowVirtualNetworkAccess: z.boolean().optional(),
        peeringState: z.enum(["Initiated", "Connected", "Disconnected"]).optional(),
        remoteAddressSpace: z.object({ addressPrefixes: z.array(z.string()).optional() }).optional(),
        remoteVirtualNetwork: z.object({ id: z.string().optional() }).optional(),
        useRemoteGateways: z.boolean().optional(),
      })
      .optional(),
  })
  .describe("Virtual network peering resource to create or update");

const subscriptionScopeSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const vnetScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const subnetScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    subnetName: subnetNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const peeringScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    virtualNetworkPeeringName: peeringNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const vnetGetSchema = vnetScopeSchema.extend({ expand: expandSchema }).strict();

const subnetGetSchema = subnetScopeSchema.extend({ expand: expandSchema }).strict();

const vnetCheckIpSchema = vnetScopeSchema.extend({ ipAddress: ipAddressSchema }).strict();

const vnetBodyArgsSchema = vnetScopeSchema
  .extend({ body: vnetBodySchema })
  .strict();

const vnetTagsSchema = vnetScopeSchema
  .extend({ body: z.object({ tags: tagsSchema }).describe("Tags object for patch operations") })
  .strict();

const subnetBodyArgsSchema = subnetScopeSchema.extend({ body: subnetBodySchema }).strict();

const preparePoliciesSchema = subnetScopeSchema
  .extend({
    body: z
      .object({
        serviceName: z.string().optional(),
        networkIntentPolicyConfigurations: z
          .array(
            z.object({
              networkIntentPolicyName: z.string().optional(),
              sourceNetworkIntentPolicy: z.object({ id: z.string().optional() }).optional(),
            })
          )
          .optional(),
      })
      .describe("Parameters supplied to prepare subnet by applying network intent policies"),
  })
  .strict();

const unpreparePoliciesSchema = subnetScopeSchema
  .extend({
    body: z
      .object({ serviceName: z.string().optional() })
      .describe("Parameters supplied to unprepare subnet to remove network intent policies"),
  })
  .strict();

const peeringBodyArgsSchema = peeringScopeSchema.extend({ body: peeringBodySchema }).strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "virtual_networks_list_all",
      description:
        "Gets all virtual networks in a subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks",
      operationId: "VirtualNetworks_ListAll",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(subscriptionScopeSchema, input, async (parsed): Promise<VirtualNetworkListResult> =>
          client.virtualNetworksListAll({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_networks_list",
      description: `Gets all virtual networks in a resource group from GET ${VNETS_PATH}.`,
      method: "GET",
      path: VNETS_PATH,
      operationId: "VirtualNetworks_List",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(resourceGroupScopeSchema, input, async (parsed): Promise<VirtualNetworkListResult> =>
          client.virtualNetworksList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_networks_get",
      description: `Gets the specified virtual network by resource group from GET ${VNET_PATH}.`,
      method: "GET",
      path: VNET_PATH,
      operationId: "VirtualNetworks_Get",
      inputSchema: vnetGetSchema,
      handler: (input) =>
        run(vnetGetSchema, input, async (parsed): Promise<VirtualNetwork> =>
          client.virtualNetworksGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            expand: parsed.expand,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_networks_create_or_update",
      description: `Creates or updates a virtual network in the specified resource group from PUT ${VNET_PATH}.`,
      method: "PUT",
      path: VNET_PATH,
      operationId: "VirtualNetworks_CreateOrUpdate",
      inputSchema: vnetBodyArgsSchema,
      handler: (input) =>
        run(vnetBodyArgsSchema, input, async (parsed): Promise<VirtualNetwork> =>
          client.virtualNetworksCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as VirtualNetwork
          )
        ),
    },
    {
      name: "virtual_networks_update_tags",
      description: `Updates virtual network tags from PATCH ${VNET_PATH}.`,
      method: "PATCH",
      path: VNET_PATH,
      operationId: "VirtualNetworks_UpdateTags",
      inputSchema: vnetTagsSchema,
      handler: (input) =>
        run(vnetTagsSchema, input, async (parsed): Promise<VirtualNetwork> =>
          client.virtualNetworksUpdateTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as TagsObject
          )
        ),
    },
    {
      name: "virtual_networks_delete",
      description: `Deletes the specified virtual network from DELETE ${VNET_PATH}.`,
      method: "DELETE",
      path: VNET_PATH,
      operationId: "VirtualNetworks_Delete",
      inputSchema: vnetScopeSchema,
      handler: (input) =>
        run(vnetScopeSchema, input, async (parsed): Promise<undefined> =>
          client.virtualNetworksDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_networks_check_ip_address_availability",
      description: `Checks whether a private IP address is available for use from GET ${VNET_PATH}/CheckIPAddressAvailability.`,
      method: "GET",
      path: `${VNET_PATH}/CheckIPAddressAvailability`,
      operationId: "VirtualNetworks_CheckIPAddressAvailability",
      inputSchema: vnetCheckIpSchema,
      handler: (input) =>
        run(vnetCheckIpSchema, input, async (parsed): Promise<IPAddressAvailabilityResult> =>
          client.virtualNetworksCheckIPAddressAvailability({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            ipAddress: parsed.ipAddress,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_networks_list_usage",
      description: `Lists usage stats from GET ${VNET_PATH}/usages.`,
      method: "GET",
      path: `${VNET_PATH}/usages`,
      operationId: "VirtualNetworks_ListUsage",
      inputSchema: vnetScopeSchema,
      handler: (input) =>
        run(vnetScopeSchema, input, async (parsed): Promise<VirtualNetworkListUsageResult> =>
          client.virtualNetworksListUsage({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "subnets_list",
      description: `Gets all subnets in a virtual network from GET ${SUBNETS_PATH}.`,
      method: "GET",
      path: SUBNETS_PATH,
      operationId: "Subnets_List",
      inputSchema: vnetScopeSchema,
      handler: (input) =>
        run(vnetScopeSchema, input, async (parsed): Promise<SubnetListResult> =>
          client.subnetsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "subnets_get",
      description: `Gets the specified subnet by virtual network and resource group from GET ${SUBNET_PATH}.`,
      method: "GET",
      path: SUBNET_PATH,
      operationId: "Subnets_Get",
      inputSchema: subnetGetSchema,
      handler: (input) =>
        run(subnetGetSchema, input, async (parsed): Promise<Subnet> =>
          client.subnetsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            subnetName: parsed.subnetName,
            expand: parsed.expand,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "subnets_create_or_update",
      description: `Creates or updates a subnet in the specified virtual network from PUT ${SUBNET_PATH}.`,
      method: "PUT",
      path: SUBNET_PATH,
      operationId: "Subnets_CreateOrUpdate",
      inputSchema: subnetBodyArgsSchema,
      handler: (input) =>
        run(subnetBodyArgsSchema, input, async (parsed): Promise<Subnet> =>
          client.subnetsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              subnetName: parsed.subnetName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as Subnet
          )
        ),
    },
    {
      name: "subnets_delete",
      description: `Deletes the specified subnet from DELETE ${SUBNET_PATH}.`,
      method: "DELETE",
      path: SUBNET_PATH,
      operationId: "Subnets_Delete",
      inputSchema: subnetScopeSchema,
      handler: (input) =>
        run(subnetScopeSchema, input, async (parsed): Promise<undefined> =>
          client.subnetsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            subnetName: parsed.subnetName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "subnets_prepare_network_policies",
      description: `Prepares a subnet by applying network intent policies from POST ${SUBNET_PATH}/PrepareNetworkPolicies.`,
      method: "POST",
      path: `${SUBNET_PATH}/PrepareNetworkPolicies`,
      operationId: "Subnets_PrepareNetworkPolicies",
      inputSchema: preparePoliciesSchema,
      handler: (input) =>
        run(preparePoliciesSchema, input, async (parsed): Promise<undefined> =>
          client.subnetsPrepareNetworkPolicies(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              subnetName: parsed.subnetName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "subnets_unprepare_network_policies",
      description: `Unprepares a subnet by removing network intent policies from POST ${SUBNET_PATH}/UnprepareNetworkPolicies.`,
      method: "POST",
      path: `${SUBNET_PATH}/UnprepareNetworkPolicies`,
      operationId: "Subnets_UnprepareNetworkPolicies",
      inputSchema: unpreparePoliciesSchema,
      handler: (input) =>
        run(unpreparePoliciesSchema, input, async (parsed): Promise<undefined> =>
          client.subnetsUnprepareNetworkPolicies(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              subnetName: parsed.subnetName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "resource_navigation_links_list",
      description: `Gets a list of resource navigation links for a subnet from GET ${SUBNET_PATH}/ResourceNavigationLinks.`,
      method: "GET",
      path: `${SUBNET_PATH}/ResourceNavigationLinks`,
      operationId: "ResourceNavigationLinks_List",
      inputSchema: subnetScopeSchema,
      handler: (input) =>
        run(subnetScopeSchema, input, async (parsed): Promise<ResourceNavigationLinksListResult> =>
          client.resourceNavigationLinksList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            subnetName: parsed.subnetName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "service_association_links_list",
      description: `Gets a list of service association links for a subnet from GET ${SUBNET_PATH}/ServiceAssociationLinks.`,
      method: "GET",
      path: `${SUBNET_PATH}/ServiceAssociationLinks`,
      operationId: "ServiceAssociationLinks_List",
      inputSchema: subnetScopeSchema,
      handler: (input) =>
        run(subnetScopeSchema, input, async (parsed): Promise<ServiceAssociationLinksListResult> =>
          client.serviceAssociationLinksList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            subnetName: parsed.subnetName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_network_peerings_list",
      description: `Gets all virtual network peerings in a virtual network from GET ${PEERINGS_PATH}.`,
      method: "GET",
      path: PEERINGS_PATH,
      operationId: "VirtualNetworkPeerings_List",
      inputSchema: vnetScopeSchema,
      handler: (input) =>
        run(vnetScopeSchema, input, async (parsed): Promise<VirtualNetworkPeeringListResult> =>
          client.virtualNetworkPeeringsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_network_peerings_get",
      description: `Gets the specified virtual network peering from GET ${PEERING_PATH}.`,
      method: "GET",
      path: PEERING_PATH,
      operationId: "VirtualNetworkPeerings_Get",
      inputSchema: peeringScopeSchema,
      handler: (input) =>
        run(peeringScopeSchema, input, async (parsed): Promise<VirtualNetworkPeering> =>
          client.virtualNetworkPeeringsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            virtualNetworkPeeringName: parsed.virtualNetworkPeeringName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_network_peerings_create_or_update",
      description: `Creates or updates a peering in the specified virtual network from PUT ${PEERING_PATH}.`,
      method: "PUT",
      path: PEERING_PATH,
      operationId: "VirtualNetworkPeerings_CreateOrUpdate",
      inputSchema: peeringBodyArgsSchema,
      handler: (input) =>
        run(peeringBodyArgsSchema, input, async (parsed): Promise<VirtualNetworkPeering> =>
          client.virtualNetworkPeeringsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              virtualNetworkPeeringName: parsed.virtualNetworkPeeringName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as VirtualNetworkPeering
          )
        ),
    },
    {
      name: "virtual_network_peerings_delete",
      description: `Deletes the specified virtual network peering from DELETE ${PEERING_PATH}.`,
      method: "DELETE",
      path: PEERING_PATH,
      operationId: "VirtualNetworkPeerings_Delete",
      inputSchema: peeringScopeSchema,
      handler: (input) =>
        run(peeringScopeSchema, input, async (parsed): Promise<undefined> =>
          client.virtualNetworkPeeringsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            virtualNetworkPeeringName: parsed.virtualNetworkPeeringName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
