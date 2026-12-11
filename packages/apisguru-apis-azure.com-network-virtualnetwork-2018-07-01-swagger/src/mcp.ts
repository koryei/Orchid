import { z } from "zod";
import { VirtualNetworkClient } from "./client-core.js";
import {
  checkIpAddressAvailabilitySchema,
  peeringKeySchema,
  peeringWithBodySchema,
  redactToken,
  resourceGroupScopeSchema,
  run,
  subnetKeySchema,
  subnetWithBodySchema,
  subnetWithExpandSchema,
  subscriptionScopeSchema,
  virtualNetworkKeySchema,
  virtualNetworkWithBodySchema,
  virtualNetworkWithExpandSchema,
  virtualNetworkWithTagsSchema,
  type McpTextContent,
  type McpToolResult,
} from "./mcp-schemas.js";

export {
  checkIpAddressAvailabilitySchema,
  errorResult,
  peeringKeySchema,
  peeringWithBodySchema,
  redactToken,
  resourceGroupScopeSchema,
  run,
  subnetKeySchema,
  subnetWithBodySchema,
  subnetWithExpandSchema,
  subscriptionScopeSchema,
  textResult,
  virtualNetworkKeySchema,
  virtualNetworkWithBodySchema,
  virtualNetworkWithExpandSchema,
  virtualNetworkWithTagsSchema,
  type McpTextContent,
  type McpToolResult,
} from "./mcp-schemas.js";

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<S extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: S;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Azure Virtual Network API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetwork-2018-07-01-swagger";
const SERVER_VERSION = "0.1.0";

const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}";
const VNET_BASE = `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}`;
const VNET_COLLECTION = `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks`;

interface ToolSpec<S extends z.ZodTypeAny, Out> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: S;
  readonly execute: (parsed: z.infer<S>) => Promise<Out>;
}

function define<S extends z.ZodTypeAny, Out>(spec: ToolSpec<S, Out>): McpTool<S> {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.schema,
    handler: (input) => run(spec.schema, input, spec.execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: VirtualNetworkClient): readonly McpTool[] {
  const tools: McpTool[] = [
    define({
      name: "virtual_networks_list_all",
      description: "Gets all virtual networks in a subscription.",
      method: "GET",
      path: `${SUBSCRIPTIONS}/providers/Microsoft.Network/virtualNetworks`,
      operationId: "VirtualNetworks_ListAll",
      schema: subscriptionScopeSchema,
      execute: (parsed) => client.listAllVirtualNetworks(parsed.subscriptionId),
    }),
    define({
      name: "virtual_networks_list",
      description: "Gets all virtual networks in a resource group.",
      method: "GET",
      path: VNET_COLLECTION,
      operationId: "VirtualNetworks_List",
      schema: resourceGroupScopeSchema,
      execute: (parsed) => client.listVirtualNetworks(parsed.subscriptionId, parsed.resourceGroupName),
    }),
    define({
      name: "virtual_networks_delete",
      description: "Deletes the specified virtual network.",
      method: "DELETE",
      path: VNET_BASE,
      operationId: "VirtualNetworks_Delete",
      schema: virtualNetworkKeySchema,
      execute: async (parsed) => {
        await client.deleteVirtualNetwork(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.virtualNetworkName
        );
        return null;
      },
    }),
    define({
      name: "virtual_networks_get",
      description: "Gets the specified virtual network by resource group.",
      method: "GET",
      path: VNET_BASE,
      operationId: "VirtualNetworks_Get",
      schema: virtualNetworkWithExpandSchema,
      execute: (parsed) =>
        client.getVirtualNetwork(parsed.subscriptionId, parsed.resourceGroupName, parsed.virtualNetworkName, {
          expand: parsed.expand,
        }),
    }),
    define({
      name: "virtual_networks_update_tags",
      description: "Updates a virtual network tags.",
      method: "PATCH",
      path: VNET_BASE,
      operationId: "VirtualNetworks_UpdateTags",
      schema: virtualNetworkWithTagsSchema,
      execute: (parsed) =>
        client.updateVirtualNetworkTags(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.virtualNetworkName,
          parsed.body
        ),
    }),
    define({
      name: "virtual_networks_create_or_update",
      description: "Creates or updates a virtual network in the specified resource group.",
      method: "PUT",
      path: VNET_BASE,
      operationId: "VirtualNetworks_CreateOrUpdate",
      schema: virtualNetworkWithBodySchema,
      execute: (parsed) =>
        client.createOrUpdateVirtualNetwork(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.virtualNetworkName,
          parsed.body
        ),
    }),
    define({
      name: "virtual_networks_check_ip_address_availability",
      description: "Checks whether a private IP address is available for use.",
      method: "GET",
      path: `${VNET_BASE}/CheckIPAddressAvailability`,
      operationId: "VirtualNetworks_CheckIPAddressAvailability",
      schema: checkIpAddressAvailabilitySchema,
      execute: (parsed) =>
        client.checkIpAddressAvailability(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.virtualNetworkName,
          { ipAddress: parsed.ipAddress }
        ),
    }),
    define({
      name: "subnets_list",
      description: "Gets all subnets in a virtual network.",
      method: "GET",
      path: `${VNET_BASE}/subnets`,
      operationId: "Subnets_List",
      schema: virtualNetworkKeySchema,
      execute: (parsed) =>
        client.listSubnets(parsed.subscriptionId, parsed.resourceGroupName, parsed.virtualNetworkName),
    }),
    define({
      name: "subnets_delete",
      description: "Deletes the specified subnet.",
      method: "DELETE",
      path: `${VNET_BASE}/subnets/{subnetName}`,
      operationId: "Subnets_Delete",
      schema: subnetKeySchema,
      execute: async (parsed) => {
        await client.deleteSubnet(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.virtualNetworkName,
          parsed.subnetName
        );
        return null;
      },
    }),
    define({
      name: "subnets_get",
      description: "Gets the specified subnet by virtual network and resource group.",
      method: "GET",
      path: `${VNET_BASE}/subnets/{subnetName}`,
      operationId: "Subnets_Get",
      schema: subnetWithExpandSchema,
      execute: (parsed) =>
        client.getSubnet(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.virtualNetworkName,
          parsed.subnetName,
          { expand: parsed.expand }
        ),
    }),
    define({
      name: "subnets_create_or_update",
      description: "Creates or updates a subnet in the specified virtual network.",
      method: "PUT",
      path: `${VNET_BASE}/subnets/{subnetName}`,
      operationId: "Subnets_CreateOrUpdate",
      schema: subnetWithBodySchema,
      execute: (parsed) =>
        client.createOrUpdateSubnet(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.virtualNetworkName,
          parsed.subnetName,
          parsed.body
        ),
    }),
    define({
      name: "virtual_networks_list_usage",
      description: "Lists usage stats.",
      method: "GET",
      path: `${VNET_BASE}/usages`,
      operationId: "VirtualNetworks_ListUsage",
      schema: virtualNetworkKeySchema,
      execute: (parsed) =>
        client.listVirtualNetworkUsage(parsed.subscriptionId, parsed.resourceGroupName, parsed.virtualNetworkName),
    }),
    define({
      name: "virtual_network_peerings_list",
      description: "Gets all virtual network peerings in a virtual network.",
      method: "GET",
      path: `${VNET_BASE}/virtualNetworkPeerings`,
      operationId: "VirtualNetworkPeerings_List",
      schema: virtualNetworkKeySchema,
      execute: (parsed) =>
        client.listVirtualNetworkPeerings(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.virtualNetworkName
        ),
    }),
    define({
      name: "virtual_network_peerings_delete",
      description: "Deletes the specified virtual network peering.",
      method: "DELETE",
      path: `${VNET_BASE}/virtualNetworkPeerings/{virtualNetworkPeeringName}`,
      operationId: "VirtualNetworkPeerings_Delete",
      schema: peeringKeySchema,
      execute: async (parsed) => {
        await client.deleteVirtualNetworkPeering(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.virtualNetworkName,
          parsed.virtualNetworkPeeringName
        );
        return null;
      },
    }),
    define({
      name: "virtual_network_peerings_get",
      description: "Gets the specified virtual network peering.",
      method: "GET",
      path: `${VNET_BASE}/virtualNetworkPeerings/{virtualNetworkPeeringName}`,
      operationId: "VirtualNetworkPeerings_Get",
      schema: peeringKeySchema,
      execute: (parsed) =>
        client.getVirtualNetworkPeering(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.virtualNetworkName,
          parsed.virtualNetworkPeeringName
        ),
    }),
    define({
      name: "virtual_network_peerings_create_or_update",
      description: "Creates or updates a peering in the specified virtual network.",
      method: "PUT",
      path: `${VNET_BASE}/virtualNetworkPeerings/{virtualNetworkPeeringName}`,
      operationId: "VirtualNetworkPeerings_CreateOrUpdate",
      schema: peeringWithBodySchema,
      execute: (parsed) =>
        client.createOrUpdateVirtualNetworkPeering(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.virtualNetworkName,
          parsed.virtualNetworkPeeringName,
          parsed.body
        ),
    }),
  ];
  return tools;
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: VirtualNetworkClient): McpServer {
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
        return { content: [{ type: "text", text: `Unknown tool: ${redactToken(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new VirtualNetworkClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new VirtualNetworkClient());
