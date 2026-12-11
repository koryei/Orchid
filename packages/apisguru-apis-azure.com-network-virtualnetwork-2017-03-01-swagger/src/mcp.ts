import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  assertSafeJsonDepth,
  redactSecrets,
  type ClientOptions,
  type IPAddressAvailabilityResult,
  type Subnet,
  type SubnetListResult,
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

/** Semantic MCP server exposing every operation of the Azure Network API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetwork-2017-03-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Upper bounds keep every schema linear-time and every payload bounded. */
const MAX_IDENTIFIER = 256;
const MAX_QUERY = 256;
const MAX_PREFIX = 1024;
const MAX_COLLECTION = 256;

const identifier = z.string().min(1).max(MAX_IDENTIFIER);
const subscriptionId = identifier.optional().describe("Azure subscription id (defaults to the client value)");
const resourceGroupName = identifier.optional().describe("Resource group name (defaults to the client value)");
const virtualNetworkName = identifier.describe("Name of the virtual network");
const subnetName = identifier.describe("Name of the subnet");
const virtualNetworkPeeringName = identifier.describe("Name of the virtual network peering");
const expand = z.string().max(MAX_QUERY).optional().describe("OData $expand expression");

const jsonObject = z.record(z.unknown()).describe("Arbitrary JSON resource payload");
const addressPrefixes = z.array(z.string().max(MAX_PREFIX)).max(MAX_PREFIX).optional();

const subnetBody = z
  .object({
    id: z.string().max(MAX_PREFIX).optional(),
    name: z.string().max(MAX_IDENTIFIER).optional(),
    type: z.string().max(MAX_IDENTIFIER).optional(),
    etag: z.string().max(MAX_QUERY).optional(),
    properties: z
      .object({
        addressPrefix: z.string().max(MAX_QUERY).optional(),
        provisioningState: z.string().max(MAX_QUERY).optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough()
  .describe("Subnet resource to create or update");

const peeringBody = z
  .object({
    id: z.string().max(MAX_PREFIX).optional(),
    name: z.string().max(MAX_IDENTIFIER).optional(),
    type: z.string().max(MAX_IDENTIFIER).optional(),
    etag: z.string().max(MAX_QUERY).optional(),
    properties: z
      .object({
        allowForwardedTraffic: z.boolean().optional(),
        allowGatewayTransit: z.boolean().optional(),
        allowVirtualNetworkAccess: z.boolean().optional(),
        peeringState: z.string().max(MAX_QUERY).optional(),
        provisioningState: z.string().max(MAX_QUERY).optional(),
        useRemoteGateways: z.boolean().optional(),
        remoteVirtualNetwork: z.object({ id: z.string().max(MAX_PREFIX).optional() }).passthrough().optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough()
  .describe("Virtual network peering resource to create or update");

const virtualNetworkBody = z
  .object({
    id: z.string().max(MAX_PREFIX).optional(),
    name: z.string().max(MAX_IDENTIFIER).optional(),
    type: z.string().max(MAX_IDENTIFIER).optional(),
    location: z.string().max(MAX_IDENTIFIER).optional(),
    tags: z.record(z.string().max(MAX_QUERY)).optional(),
    etag: z.string().max(MAX_QUERY).optional(),
    properties: z
      .object({
        addressSpace: z.object({ addressPrefixes }).passthrough().optional(),
        dhcpOptions: z.object({ dnsServers: addressPrefixes }).passthrough().optional(),
        provisioningState: z.string().max(MAX_QUERY).optional(),
        resourceGuid: z.string().max(MAX_QUERY).optional(),
        subnets: z.array(jsonObject).max(MAX_COLLECTION).optional(),
        virtualNetworkPeerings: z.array(jsonObject).max(MAX_COLLECTION).optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough()
  .describe("Virtual network resource to create or update");

const listAllSchema = z.object({ subscriptionId }).strict();
const listSchema = z.object({ subscriptionId, resourceGroupName }).strict();
const getVnetSchema = z.object({ subscriptionId, resourceGroupName, virtualNetworkName, expand }).strict();
const createVnetSchema = z
  .object({ subscriptionId, resourceGroupName, virtualNetworkName, body: virtualNetworkBody })
  .strict();
const deleteVnetSchema = z.object({ subscriptionId, resourceGroupName, virtualNetworkName }).strict();
const checkIpSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    virtualNetworkName,
    ipAddress: z.string().min(1).max(64).optional().describe("Private IP address to verify"),
  })
  .strict();
const listSubnetsSchema = z.object({ subscriptionId, resourceGroupName, virtualNetworkName }).strict();
const getSubnetSchema = z.object({ subscriptionId, resourceGroupName, virtualNetworkName, subnetName, expand }).strict();
const createSubnetSchema = z
  .object({ subscriptionId, resourceGroupName, virtualNetworkName, subnetName, body: subnetBody })
  .strict();
const deleteSubnetSchema = z.object({ subscriptionId, resourceGroupName, virtualNetworkName, subnetName }).strict();
const usageSchema = z.object({ subscriptionId, resourceGroupName, virtualNetworkName }).strict();
const listPeeringsSchema = z.object({ subscriptionId, resourceGroupName, virtualNetworkName }).strict();
const getPeeringSchema = z
  .object({ subscriptionId, resourceGroupName, virtualNetworkName, virtualNetworkPeeringName })
  .strict();
const createPeeringSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    virtualNetworkName,
    virtualNetworkPeeringName,
    body: peeringBody,
  })
  .strict();
const deletePeeringSchema = z
  .object({ subscriptionId, resourceGroupName, virtualNetworkName, virtualNetworkPeeringName })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = redactSecrets(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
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
    assertSafeJsonDepth(input);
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

const VNET_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}";
const SUBNET_PATH = `${VNET_PATH}/subnets/{subnetName}`;
const PEERING_PATH = `${VNET_PATH}/virtualNetworkPeerings/{virtualNetworkPeeringName}`;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "virtual_networks_list_all",
      description: "List every virtual network in a subscription (VirtualNetworks_ListAll).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks",
      operationId: "VirtualNetworks_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed): Promise<VirtualNetworkListResult> =>
          client.listAllVirtualNetworks({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "virtual_networks_list",
      description: "List every virtual network inside a resource group (VirtualNetworks_List).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks",
      operationId: "VirtualNetworks_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<VirtualNetworkListResult> =>
          client.listVirtualNetworks({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
          })
        ),
    },
    {
      name: "virtual_networks_delete",
      description: "Delete the specified virtual network (VirtualNetworks_Delete).",
      method: "DELETE",
      path: VNET_PATH,
      operationId: "VirtualNetworks_Delete",
      inputSchema: deleteVnetSchema,
      handler: (input) =>
        run(deleteVnetSchema, input, async (parsed): Promise<void> =>
          client.deleteVirtualNetwork({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
          })
        ),
    },
    {
      name: "virtual_networks_get",
      description: "Get one virtual network by resource group and name (VirtualNetworks_Get).",
      method: "GET",
      path: VNET_PATH,
      operationId: "VirtualNetworks_Get",
      inputSchema: getVnetSchema,
      handler: (input) =>
        run(getVnetSchema, input, async (parsed): Promise<VirtualNetwork> =>
          client.getVirtualNetwork({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            expand: parsed.expand,
          })
        ),
    },
    {
      name: "virtual_networks_create_or_update",
      description: "Create or update a virtual network in a resource group (VirtualNetworks_CreateOrUpdate).",
      method: "PUT",
      path: VNET_PATH,
      operationId: "VirtualNetworks_CreateOrUpdate",
      inputSchema: createVnetSchema,
      handler: (input) =>
        run(createVnetSchema, input, async (parsed): Promise<VirtualNetwork> =>
          client.createOrUpdateVirtualNetwork({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            body: parsed.body as VirtualNetwork,
          })
        ),
    },
    {
      name: "virtual_networks_check_ip_address_availability",
      description:
        "Check whether a private IP address is available in a virtual network (VirtualNetworks_CheckIPAddressAvailability).",
      method: "GET",
      path: `${VNET_PATH}/CheckIPAddressAvailability`,
      operationId: "VirtualNetworks_CheckIPAddressAvailability",
      inputSchema: checkIpSchema,
      handler: (input) =>
        run(checkIpSchema, input, async (parsed): Promise<IPAddressAvailabilityResult> =>
          client.checkIpAddressAvailability({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            ipAddress: parsed.ipAddress,
          })
        ),
    },
    {
      name: "subnets_list",
      description: "List all subnets of a virtual network (Subnets_List).",
      method: "GET",
      path: `${VNET_PATH}/subnets`,
      operationId: "Subnets_List",
      inputSchema: listSubnetsSchema,
      handler: (input) =>
        run(listSubnetsSchema, input, async (parsed): Promise<SubnetListResult> =>
          client.listSubnets({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
          })
        ),
    },
    {
      name: "subnets_delete",
      description: "Delete a subnet from a virtual network (Subnets_Delete).",
      method: "DELETE",
      path: SUBNET_PATH,
      operationId: "Subnets_Delete",
      inputSchema: deleteSubnetSchema,
      handler: (input) =>
        run(deleteSubnetSchema, input, async (parsed): Promise<void> =>
          client.deleteSubnet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            subnetName: parsed.subnetName,
          })
        ),
    },
    {
      name: "subnets_get",
      description: "Get one subnet by virtual network and resource group (Subnets_Get).",
      method: "GET",
      path: SUBNET_PATH,
      operationId: "Subnets_Get",
      inputSchema: getSubnetSchema,
      handler: (input) =>
        run(getSubnetSchema, input, async (parsed): Promise<Subnet> =>
          client.getSubnet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            subnetName: parsed.subnetName,
            expand: parsed.expand,
          })
        ),
    },
    {
      name: "subnets_create_or_update",
      description: "Create or update a subnet in a virtual network (Subnets_CreateOrUpdate).",
      method: "PUT",
      path: SUBNET_PATH,
      operationId: "Subnets_CreateOrUpdate",
      inputSchema: createSubnetSchema,
      handler: (input) =>
        run(createSubnetSchema, input, async (parsed): Promise<Subnet> =>
          client.createOrUpdateSubnet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            subnetName: parsed.subnetName,
            body: parsed.body as Subnet,
          })
        ),
    },
    {
      name: "virtual_networks_list_usage",
      description: "List usage statistics for a virtual network (VirtualNetworks_ListUsage).",
      method: "GET",
      path: `${VNET_PATH}/usages`,
      operationId: "VirtualNetworks_ListUsage",
      inputSchema: usageSchema,
      handler: (input) =>
        run(usageSchema, input, async (parsed): Promise<VirtualNetworkListUsageResult> =>
          client.listUsage({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
          })
        ),
    },
    {
      name: "virtual_network_peerings_list",
      description: "List all peerings of a virtual network (VirtualNetworkPeerings_List).",
      method: "GET",
      path: `${VNET_PATH}/virtualNetworkPeerings`,
      operationId: "VirtualNetworkPeerings_List",
      inputSchema: listPeeringsSchema,
      handler: (input) =>
        run(listPeeringsSchema, input, async (parsed): Promise<VirtualNetworkPeeringListResult> =>
          client.listPeerings({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
          })
        ),
    },
    {
      name: "virtual_network_peerings_delete",
      description: "Delete a virtual network peering (VirtualNetworkPeerings_Delete).",
      method: "DELETE",
      path: PEERING_PATH,
      operationId: "VirtualNetworkPeerings_Delete",
      inputSchema: deletePeeringSchema,
      handler: (input) =>
        run(deletePeeringSchema, input, async (parsed): Promise<void> =>
          client.deletePeering({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            virtualNetworkPeeringName: parsed.virtualNetworkPeeringName,
          })
        ),
    },
    {
      name: "virtual_network_peerings_get",
      description: "Get one virtual network peering (VirtualNetworkPeerings_Get).",
      method: "GET",
      path: PEERING_PATH,
      operationId: "VirtualNetworkPeerings_Get",
      inputSchema: getPeeringSchema,
      handler: (input) =>
        run(getPeeringSchema, input, async (parsed): Promise<VirtualNetworkPeering> =>
          client.getPeering({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            virtualNetworkPeeringName: parsed.virtualNetworkPeeringName,
          })
        ),
    },
    {
      name: "virtual_network_peerings_create_or_update",
      description: "Create or update a peering in a virtual network (VirtualNetworkPeerings_CreateOrUpdate).",
      method: "PUT",
      path: PEERING_PATH,
      operationId: "VirtualNetworkPeerings_CreateOrUpdate",
      inputSchema: createPeeringSchema,
      handler: (input) =>
        run(createPeeringSchema, input, async (parsed): Promise<VirtualNetworkPeering> =>
          client.createOrUpdatePeering({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            virtualNetworkPeeringName: parsed.virtualNetworkPeeringName,
            body: parsed.body as VirtualNetworkPeering,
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
