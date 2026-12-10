import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetwork-2017-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionShape = {
  subscriptionId: z.string().min(1).describe("The Microsoft Azure subscription identifier"),
  apiVersion: z.string().min(1).optional().describe("Client API version, defaults to 2017-11-01"),
};

const resourceGroupShape = {
  ...subscriptionShape,
  resourceGroupName: z.string().min(1).describe("The name of the resource group"),
};

const vnetShape = {
  ...resourceGroupShape,
  virtualNetworkName: z.string().min(1).describe("The name of the virtual network"),
};

const subnetShape = {
  ...vnetShape,
  subnetName: z.string().min(1).describe("The name of the subnet"),
};

const peeringShape = {
  ...vnetShape,
  virtualNetworkPeeringName: z.string().min(1).describe("The name of the virtual network peering"),
};

const tagsSchema = z.record(z.string()).describe("Resource tags applied to the virtual network");

const virtualNetworkBody = z
  .object({
    location: z.string().optional().describe("Resource location"),
    tags: tagsSchema.optional(),
    properties: z
      .object({
        addressSpace: z
          .object({ addressPrefixes: z.array(z.string()).optional() })
          .optional()
          .describe("Address space reserved for the virtual network"),
        dhcpOptions: z
          .object({ dnsServers: z.array(z.string()).optional() })
          .optional()
          .describe("DNS servers available to VMs in the virtual network"),
        enableDdosProtection: z.boolean().optional(),
        enableVmProtection: z.boolean().optional(),
        subnets: z.array(z.record(z.unknown())).optional().describe("Subnets in the virtual network"),
        virtualNetworkPeerings: z
          .array(z.record(z.unknown()))
          .optional()
          .describe("Peerings in the virtual network"),
      })
      .optional(),
  })
  .strict();

const subnetBody = z
  .object({
    name: z.string().optional().describe("Subnet name"),
    properties: z
      .object({
        addressPrefix: z.string().optional().describe("The address prefix for the subnet"),
        serviceEndpoints: z
          .array(
            z.object({
              service: z.string().optional(),
              locations: z.array(z.string()).optional(),
            })
          )
          .optional()
          .describe("Service endpoints attached to the subnet"),
      })
      .optional(),
  })
  .strict();

const peeringBody = z
  .object({
    name: z.string().optional().describe("Peering name"),
    properties: z
      .object({
        allowForwardedTraffic: z.boolean().optional(),
        allowGatewayTransit: z.boolean().optional(),
        allowVirtualNetworkAccess: z.boolean().optional(),
        useRemoteGateways: z.boolean().optional(),
        remoteVirtualNetwork: z
          .object({ id: z.string().optional() })
          .optional()
          .describe("Remote virtual network reference"),
        remoteAddressSpace: z
          .object({ addressPrefixes: z.array(z.string()).optional() })
          .optional(),
      })
      .optional(),
  })
  .strict();

const listAllSchema = z.object(subscriptionShape).strict();
const listSchema = z.object(resourceGroupShape).strict();
const getSchema = z
  .object({ ...vnetShape, expand: z.string().optional().describe("Expands referenced resources") })
  .strict();
const createSchema = z.object({ ...vnetShape, body: virtualNetworkBody }).strict();
const updateTagsSchema = z.object({ ...vnetShape, body: z.object({ tags: tagsSchema.optional() }).strict() }).strict();
const deleteSchema = z.object(vnetShape).strict();
const checkIpSchema = z
  .object({
    ...vnetShape,
    ipAddress: z.string().optional().describe("The private IP address to be verified"),
  })
  .strict();
const usageSchema = z.object(vnetShape).strict();
const subnetsListSchema = z.object(vnetShape).strict();
const subnetGetSchema = z
  .object({ ...subnetShape, expand: z.string().optional().describe("Expands referenced resources") })
  .strict();
const subnetPutSchema = z.object({ ...subnetShape, body: subnetBody }).strict();
const subnetDeleteSchema = z.object(subnetShape).strict();
const peeringsListSchema = z.object(vnetShape).strict();
const peeringGetSchema = z.object(peeringShape).strict();
const peeringPutSchema = z.object({ ...peeringShape, body: peeringBody }).strict();
const peeringDeleteSchema = z.object(peeringShape).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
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

const VNET_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "virtual_networks_list_all",
      description: "Gets all virtual networks in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks",
      operationId: "VirtualNetworks_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, (parsed) => client.virtualNetworksListAll(parsed)),
    },
    {
      name: "virtual_networks_list",
      description: "Gets all virtual networks in a resource group.",
      method: "GET",
      path: VNET_BASE,
      operationId: "VirtualNetworks_List",
      inputSchema: listSchema,
      handler: (input) => run(listSchema, input, (parsed) => client.virtualNetworksList(parsed)),
    },
    {
      name: "virtual_networks_delete",
      description: "Deletes the specified virtual network.",
      method: "DELETE",
      path: `${VNET_BASE}/{virtualNetworkName}`,
      operationId: "VirtualNetworks_Delete",
      inputSchema: deleteSchema,
      handler: (input) => run(deleteSchema, input, (parsed) => client.virtualNetworksDelete(parsed)),
    },
    {
      name: "virtual_networks_get",
      description: "Gets the specified virtual network by resource group.",
      method: "GET",
      path: `${VNET_BASE}/{virtualNetworkName}`,
      operationId: "VirtualNetworks_Get",
      inputSchema: getSchema,
      handler: (input) => run(getSchema, input, (parsed) => client.virtualNetworksGet(parsed)),
    },
    {
      name: "virtual_networks_update_tags",
      description: "Updates a virtual network tags.",
      method: "PATCH",
      path: `${VNET_BASE}/{virtualNetworkName}`,
      operationId: "VirtualNetworks_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, (parsed) =>
          client.virtualNetworksUpdateTags(parsed, parsed.body)
        ),
    },
    {
      name: "virtual_networks_create_or_update",
      description: "Creates or updates a virtual network in the specified resource group.",
      method: "PUT",
      path: `${VNET_BASE}/{virtualNetworkName}`,
      operationId: "VirtualNetworks_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, (parsed) =>
          client.virtualNetworksCreateOrUpdate(parsed, parsed.body)
        ),
    },
    {
      name: "virtual_networks_check_ip_address_availability",
      description: "Checks whether a private IP address is available for use.",
      method: "GET",
      path: `${VNET_BASE}/{virtualNetworkName}/CheckIPAddressAvailability`,
      operationId: "VirtualNetworks_CheckIPAddressAvailability",
      inputSchema: checkIpSchema,
      handler: (input) =>
        run(checkIpSchema, input, (parsed) =>
          client.virtualNetworksCheckIpAddressAvailability(parsed)
        ),
    },
    {
      name: "subnets_list",
      description: "Gets all subnets in a virtual network.",
      method: "GET",
      path: `${VNET_BASE}/{virtualNetworkName}/subnets`,
      operationId: "Subnets_List",
      inputSchema: subnetsListSchema,
      handler: (input) => run(subnetsListSchema, input, (parsed) => client.subnetsList(parsed)),
    },
    {
      name: "subnets_delete",
      description: "Deletes the specified subnet.",
      method: "DELETE",
      path: `${VNET_BASE}/{virtualNetworkName}/subnets/{subnetName}`,
      operationId: "Subnets_Delete",
      inputSchema: subnetDeleteSchema,
      handler: (input) => run(subnetDeleteSchema, input, (parsed) => client.subnetsDelete(parsed)),
    },
    {
      name: "subnets_get",
      description: "Gets the specified subnet by virtual network and resource group.",
      method: "GET",
      path: `${VNET_BASE}/{virtualNetworkName}/subnets/{subnetName}`,
      operationId: "Subnets_Get",
      inputSchema: subnetGetSchema,
      handler: (input) => run(subnetGetSchema, input, (parsed) => client.subnetsGet(parsed)),
    },
    {
      name: "subnets_create_or_update",
      description: "Creates or updates a subnet in the specified virtual network.",
      method: "PUT",
      path: `${VNET_BASE}/{virtualNetworkName}/subnets/{subnetName}`,
      operationId: "Subnets_CreateOrUpdate",
      inputSchema: subnetPutSchema,
      handler: (input) =>
        run(subnetPutSchema, input, (parsed) => client.subnetsCreateOrUpdate(parsed, parsed.body)),
    },
    {
      name: "virtual_networks_list_usage",
      description: "Lists usage stats.",
      method: "GET",
      path: `${VNET_BASE}/{virtualNetworkName}/usages`,
      operationId: "VirtualNetworks_ListUsage",
      inputSchema: usageSchema,
      handler: (input) =>
        run(usageSchema, input, (parsed) => client.virtualNetworksListUsage(parsed)),
    },
    {
      name: "virtual_network_peerings_list",
      description: "Gets all virtual network peerings in a virtual network.",
      method: "GET",
      path: `${VNET_BASE}/{virtualNetworkName}/virtualNetworkPeerings`,
      operationId: "VirtualNetworkPeerings_List",
      inputSchema: peeringsListSchema,
      handler: (input) =>
        run(peeringsListSchema, input, (parsed) => client.virtualNetworkPeeringsList(parsed)),
    },
    {
      name: "virtual_network_peerings_delete",
      description: "Deletes the specified virtual network peering.",
      method: "DELETE",
      path: `${VNET_BASE}/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}`,
      operationId: "VirtualNetworkPeerings_Delete",
      inputSchema: peeringDeleteSchema,
      handler: (input) =>
        run(peeringDeleteSchema, input, (parsed) => client.virtualNetworkPeeringsDelete(parsed)),
    },
    {
      name: "virtual_network_peerings_get",
      description: "Gets the specified virtual network peering.",
      method: "GET",
      path: `${VNET_BASE}/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}`,
      operationId: "VirtualNetworkPeerings_Get",
      inputSchema: peeringGetSchema,
      handler: (input) =>
        run(peeringGetSchema, input, (parsed) => client.virtualNetworkPeeringsGet(parsed)),
    },
    {
      name: "virtual_network_peerings_create_or_update",
      description: "Creates or updates a peering in the specified virtual network.",
      method: "PUT",
      path: `${VNET_BASE}/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}`,
      operationId: "VirtualNetworkPeerings_CreateOrUpdate",
      inputSchema: peeringPutSchema,
      handler: (input) =>
        run(peeringPutSchema, input, (parsed) =>
          client.virtualNetworkPeeringsCreateOrUpdate(parsed, parsed.body)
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
