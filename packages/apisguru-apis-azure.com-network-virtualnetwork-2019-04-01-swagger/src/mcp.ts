import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type IpAddressAvailabilityResult,
  type ListResult,
  type PrepareNetworkPoliciesRequest,
  type ResourceNavigationLink,
  type ServiceAssociationLink,
  type Subnet,
  type TagsObject,
  type VirtualNetwork,
  type VirtualNetworkPeering,
  type VirtualNetworkUsage,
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

/** Semantic MCP server exposing every operation of the Azure virtual network API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetwork-2019-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const VNET_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}";
const VNET_SUBSCRIPTION = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks";
const VNET_RESOURCE_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks";
const SUBNET_BASE = `${VNET_BASE}/subnets/{subnetName}`;
const PEERING_BASE = `${VNET_BASE}/virtualNetworkPeerings/{virtualNetworkPeeringName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-04-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const virtualNetworkNameSchema = z
  .string()
  .min(1)
  .describe("The name of the virtual network");

const subnetNameSchema = z.string().min(1).describe("The name of the subnet");

const peeringNameSchema = z.string().min(1).describe("The name of the virtual network peering");

const expandSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Expands referenced resources");

const tagsSchema = z
  .record(z.string())
  .describe("Resource tags as a string-to-string map");

const vnetBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    location: z.string().optional().describe("Resource location"),
    tags: tagsSchema.optional(),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated"),
    properties: z
      .object({
        addressSpace: z
          .object({ addressPrefixes: z.array(z.string()).optional() })
          .optional()
          .describe("Address space of the virtual network"),
        dhcpOptions: z
          .object({ dnsServers: z.array(z.string()).optional() })
          .optional()
          .describe("DNS servers available to VMs deployed in the virtual network"),
        enableDdosProtection: z.boolean().optional(),
        enableVmProtection: z.boolean().optional(),
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
        subnets: z.array(z.record(z.unknown())).optional().describe("A list of subnets in the virtual network"),
        virtualNetworkPeerings: z
          .array(z.record(z.unknown()))
          .optional()
          .describe("A list of peerings in the virtual network"),
      })
      .optional()
      .describe("Properties of the virtual network"),
  })
  .strict()
  .describe("Virtual Network resource payload");

const subnetBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    etag: z.string().optional(),
    properties: z
      .object({
        addressPrefix: z.string().optional().describe("The address prefix for the subnet"),
        addressPrefixes: z.array(z.string()).optional().describe("List of address prefixes for the subnet"),
        delegations: z.array(z.record(z.unknown())).optional(),
        serviceEndpoints: z.array(z.record(z.unknown())).optional(),
        privateEndpointNetworkPolicies: z.string().optional(),
        privateLinkServiceNetworkPolicies: z.string().optional(),
        routeTable: z.record(z.unknown()).optional(),
        networkSecurityGroup: z.record(z.unknown()).optional(),
        natGateway: z.record(z.unknown()).optional(),
        serviceEndpointPolicies: z.array(z.record(z.unknown())).optional(),
      })
      .optional()
      .describe("Properties of the subnet"),
  })
  .strict()
  .describe("Subnet resource payload");

const peeringBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    etag: z.string().optional(),
    properties: z
      .object({
        allowVirtualNetworkAccess: z.boolean().optional(),
        allowForwardedTraffic: z.boolean().optional(),
        allowGatewayTransit: z.boolean().optional(),
        useRemoteGateways: z.boolean().optional(),
        peeringState: z.enum(["Initiated", "Connected", "Disconnected"]).optional(),
        remoteVirtualNetwork: z.object({ id: z.string().optional() }).optional(),
        remoteAddressSpace: z.object({ addressPrefixes: z.array(z.string()).optional() }).optional(),
        provisioningState: z.string().optional(),
      })
      .optional()
      .describe("Properties of the virtual network peering"),
  })
  .strict()
  .describe("Virtual network peering payload");

const prepareNetworkPoliciesBodySchema = z
  .object({
    serviceName: z.string().optional().describe("The name of the service for which subnet is being prepared for"),
    resourceGroupName: z
      .string()
      .optional()
      .describe("The name of the resource group where the Network Intent Policy will be stored"),
    networkIntentPolicyConfigurations: z
      .array(
        z
          .object({
            networkIntentPolicyName: z.string().optional(),
            sourceNetworkIntentPolicy: z.record(z.unknown()).optional(),
          })
          .strict()
      )
      .optional()
      .describe("A list of NetworkIntentPolicyConfiguration"),
  })
  .strict()
  .describe("Details of PrepareNetworkPolicies for Subnet");

const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema }).strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const vnetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const subnetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    subnetName: subnetNameSchema,
    expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const peeringSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    virtualNetworkPeeringName: peeringNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const checkIpSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    ipAddress: z.string().min(1).describe("The private IP address to be verified"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const vnetBodyInputSchema = vnetSchema.extend({ body: vnetBodySchema }).strict();
const subnetBodyInputSchema = subnetSchema.extend({ body: subnetBodySchema }).strict();
const peeringBodyInputSchema = peeringSchema.extend({ body: peeringBodySchema }).strict();
const prepareNetworkPoliciesInputSchema = subnetSchema
  .extend({ body: prepareNetworkPoliciesBodySchema })
  .strict();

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolMeta {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

function tool<Schema extends z.ZodTypeAny, Out>(
  meta: ToolMeta,
  inputSchema: Schema,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): McpTool<Schema> {
  return {
    name: meta.name,
    description: meta.description,
    method: meta.method,
    path: meta.path,
    operationId: meta.operationId,
    inputSchema,
    handler: (input: unknown) => run(inputSchema, input, execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    tool(
      {
        name: "virtual_networks_list_all",
        description: `Gets all virtual networks in a subscription from GET ${VNET_SUBSCRIPTION}.`,
        method: "GET",
        path: VNET_SUBSCRIPTION,
        operationId: "VirtualNetworks_ListAll",
      },
      subscriptionSchema,
      async (parsed): Promise<ListResult<VirtualNetwork>> =>
        client.virtualNetworksListAll({
          subscriptionId: parsed.subscriptionId,
          apiVersion: parsed.apiVersion,
        })
    ),
    tool(
      {
        name: "virtual_networks_list",
        description: `Gets all virtual networks in a resource group from GET ${VNET_RESOURCE_GROUP}.`,
        method: "GET",
        path: VNET_RESOURCE_GROUP,
        operationId: "VirtualNetworks_List",
      },
      resourceGroupSchema,
      async (parsed): Promise<ListResult<VirtualNetwork>> =>
        client.virtualNetworksList({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          apiVersion: parsed.apiVersion,
        })
    ),
    tool(
      {
        name: "virtual_networks_get",
        description: `Gets the specified virtual network by resource group from GET ${VNET_BASE}.`,
        method: "GET",
        path: VNET_BASE,
        operationId: "VirtualNetworks_Get",
      },
      vnetSchema,
      async (parsed): Promise<VirtualNetwork> =>
        client.virtualNetworksGet({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          virtualNetworkName: parsed.virtualNetworkName,
          expand: parsed.expand,
          apiVersion: parsed.apiVersion,
        })
    ),
    tool(
      {
        name: "virtual_networks_create_or_update",
        description: `Creates or updates a virtual network in the specified resource group from PUT ${VNET_BASE}.`,
        method: "PUT",
        path: VNET_BASE,
        operationId: "VirtualNetworks_CreateOrUpdate",
      },
      vnetBodyInputSchema,
      async (parsed): Promise<VirtualNetwork> =>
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
    tool(
      {
        name: "virtual_networks_update_tags",
        description: `Updates a virtual network tags from PATCH ${VNET_BASE}.`,
        method: "PATCH",
        path: VNET_BASE,
        operationId: "VirtualNetworks_UpdateTags",
      },
      vnetBodyInputSchema.pick({
        subscriptionId: true,
        resourceGroupName: true,
        virtualNetworkName: true,
        apiVersion: true,
      })
        .extend({ tags: tagsSchema })
        .strict(),
      async (parsed): Promise<VirtualNetwork> => {
        const body: TagsObject = { tags: { ...parsed.tags } };
        return client.virtualNetworksUpdateTags(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            apiVersion: parsed.apiVersion,
          },
          body
        );
      }
    ),
    tool(
      {
        name: "virtual_networks_delete",
        description: `Deletes the specified virtual network from DELETE ${VNET_BASE}.`,
        method: "DELETE",
        path: VNET_BASE,
        operationId: "VirtualNetworks_Delete",
      },
      vnetSchema,
      async (parsed): Promise<void> =>
        client.virtualNetworksDelete({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          virtualNetworkName: parsed.virtualNetworkName,
          apiVersion: parsed.apiVersion,
        })
    ),
    tool(
      {
        name: "virtual_networks_check_ip_address_availability",
        description: `Checks whether a private IP address is available for use from GET ${VNET_BASE}/CheckIPAddressAvailability.`,
        method: "GET",
        path: `${VNET_BASE}/CheckIPAddressAvailability`,
        operationId: "VirtualNetworks_CheckIPAddressAvailability",
      },
      checkIpSchema,
      async (parsed): Promise<IpAddressAvailabilityResult> =>
        client.virtualNetworksCheckIpAddressAvailability({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          virtualNetworkName: parsed.virtualNetworkName,
          ipAddress: parsed.ipAddress,
          apiVersion: parsed.apiVersion,
        })
    ),
    tool(
      {
        name: "virtual_networks_list_usage",
        description: `Lists usage stats from GET ${VNET_BASE}/usages.`,
        method: "GET",
        path: `${VNET_BASE}/usages`,
        operationId: "VirtualNetworks_ListUsage",
      },
      vnetSchema,
      async (parsed): Promise<ListResult<VirtualNetworkUsage>> =>
        client.virtualNetworksListUsage({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          virtualNetworkName: parsed.virtualNetworkName,
          apiVersion: parsed.apiVersion,
        })
    ),
    tool(
      {
        name: "subnets_list",
        description: `Gets all subnets in a virtual network from GET ${VNET_BASE}/subnets.`,
        method: "GET",
        path: `${VNET_BASE}/subnets`,
        operationId: "Subnets_List",
      },
      vnetSchema,
      async (parsed): Promise<ListResult<Subnet>> =>
        client.subnetsList({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          virtualNetworkName: parsed.virtualNetworkName,
          apiVersion: parsed.apiVersion,
        })
    ),
    tool(
      {
        name: "subnets_get",
        description: `Gets the specified subnet by virtual network and resource group from GET ${SUBNET_BASE}.`,
        method: "GET",
        path: SUBNET_BASE,
        operationId: "Subnets_Get",
      },
      subnetSchema,
      async (parsed): Promise<Subnet> =>
        client.subnetsGet({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          virtualNetworkName: parsed.virtualNetworkName,
          subnetName: parsed.subnetName,
          expand: parsed.expand,
          apiVersion: parsed.apiVersion,
        })
    ),
    tool(
      {
        name: "subnets_create_or_update",
        description: `Creates or updates a subnet in the specified virtual network from PUT ${SUBNET_BASE}.`,
        method: "PUT",
        path: SUBNET_BASE,
        operationId: "Subnets_CreateOrUpdate",
      },
      subnetBodyInputSchema,
      async (parsed): Promise<Subnet> =>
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
    tool(
      {
        name: "subnets_delete",
        description: `Deletes the specified subnet from DELETE ${SUBNET_BASE}.`,
        method: "DELETE",
        path: SUBNET_BASE,
        operationId: "Subnets_Delete",
      },
      subnetSchema,
      async (parsed): Promise<void> =>
        client.subnetsDelete({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          virtualNetworkName: parsed.virtualNetworkName,
          subnetName: parsed.subnetName,
          apiVersion: parsed.apiVersion,
        })
    ),
    tool(
      {
        name: "subnets_prepare_network_policies",
        description: `Prepares a subnet by applying network intent policies from POST ${SUBNET_BASE}/PrepareNetworkPolicies.`,
        method: "POST",
        path: `${SUBNET_BASE}/PrepareNetworkPolicies`,
        operationId: "Subnets_PrepareNetworkPolicies",
      },
      prepareNetworkPoliciesInputSchema,
      async (parsed): Promise<void> =>
        client.subnetsPrepareNetworkPolicies(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            subnetName: parsed.subnetName,
            apiVersion: parsed.apiVersion,
          },
          parsed.body as PrepareNetworkPoliciesRequest
        )
    ),
    tool(
      {
        name: "resource_navigation_links_list",
        description: `Gets a list of resource navigation links for a subnet from GET ${SUBNET_BASE}/ResourceNavigationLinks.`,
        method: "GET",
        path: `${SUBNET_BASE}/ResourceNavigationLinks`,
        operationId: "ResourceNavigationLinks_List",
      },
      subnetSchema,
      async (parsed): Promise<ListResult<ResourceNavigationLink>> =>
        client.resourceNavigationLinksList({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          virtualNetworkName: parsed.virtualNetworkName,
          subnetName: parsed.subnetName,
          apiVersion: parsed.apiVersion,
        })
    ),
    tool(
      {
        name: "service_association_links_list",
        description: `Gets a list of service association links for a subnet from GET ${SUBNET_BASE}/ServiceAssociationLinks.`,
        method: "GET",
        path: `${SUBNET_BASE}/ServiceAssociationLinks`,
        operationId: "ServiceAssociationLinks_List",
      },
      subnetSchema,
      async (parsed): Promise<ListResult<ServiceAssociationLink>> =>
        client.serviceAssociationLinksList({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          virtualNetworkName: parsed.virtualNetworkName,
          subnetName: parsed.subnetName,
          apiVersion: parsed.apiVersion,
        })
    ),
    tool(
      {
        name: "virtual_network_peerings_list",
        description: `Gets all virtual network peerings in a virtual network from GET ${VNET_BASE}/virtualNetworkPeerings.`,
        method: "GET",
        path: `${VNET_BASE}/virtualNetworkPeerings`,
        operationId: "VirtualNetworkPeerings_List",
      },
      vnetSchema,
      async (parsed): Promise<ListResult<VirtualNetworkPeering>> =>
        client.virtualNetworkPeeringsList({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          virtualNetworkName: parsed.virtualNetworkName,
          apiVersion: parsed.apiVersion,
        })
    ),
    tool(
      {
        name: "virtual_network_peerings_get",
        description: `Gets the specified virtual network peering from GET ${PEERING_BASE}.`,
        method: "GET",
        path: PEERING_BASE,
        operationId: "VirtualNetworkPeerings_Get",
      },
      peeringSchema,
      async (parsed): Promise<VirtualNetworkPeering> =>
        client.virtualNetworkPeeringsGet({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          virtualNetworkName: parsed.virtualNetworkName,
          virtualNetworkPeeringName: parsed.virtualNetworkPeeringName,
          apiVersion: parsed.apiVersion,
        })
    ),
    tool(
      {
        name: "virtual_network_peerings_create_or_update",
        description: `Creates or updates a peering in the specified virtual network from PUT ${PEERING_BASE}.`,
        method: "PUT",
        path: PEERING_BASE,
        operationId: "VirtualNetworkPeerings_CreateOrUpdate",
      },
      peeringBodyInputSchema,
      async (parsed): Promise<VirtualNetworkPeering> =>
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
    tool(
      {
        name: "virtual_network_peerings_delete",
        description: `Deletes the specified virtual network peering from DELETE ${PEERING_BASE}.`,
        method: "DELETE",
        path: PEERING_BASE,
        operationId: "VirtualNetworkPeerings_Delete",
      },
      peeringSchema,
      async (parsed): Promise<void> =>
        client.virtualNetworkPeeringsDelete({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          virtualNetworkName: parsed.virtualNetworkName,
          virtualNetworkPeeringName: parsed.virtualNetworkPeeringName,
          apiVersion: parsed.apiVersion,
        })
    ),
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
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
