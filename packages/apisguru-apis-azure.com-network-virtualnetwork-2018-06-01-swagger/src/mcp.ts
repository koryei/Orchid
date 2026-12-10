import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type IPAddressAvailabilityResult,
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

/** Semantic MCP server exposing every operation of the Azure Network API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetwork-2018-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const virtualNetworkName = z.string().min(1).describe("The name of the virtual network.");
const subnetName = z.string().min(1).describe("The name of the subnet.");
const virtualNetworkPeeringName = z.string().min(1).describe("The name of the virtual network peering.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version; defaults to the client value (2018-06-01).");
const expand = z.string().min(1).optional().describe("Expands referenced resources.");
const ipAddress = z.string().min(1).optional().describe("The private IP address to be verified.");

const tagsSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

const virtualNetworkSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    properties: z
      .record(z.unknown())
      .optional()
      .describe("Properties of the virtual network (addressSpace, dhcpOptions, subnets, virtualNetworkPeerings, ...)."),
  })
  .strict();

const subnetSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("The name of the subnet."),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    properties: z
      .record(z.unknown())
      .optional()
      .describe("Properties of the subnet (addressPrefix, serviceEndpoints, networkSecurityGroup, ...)."),
  })
  .strict();

const peeringSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("The name of the peering."),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    properties: z
      .record(z.unknown())
      .optional()
      .describe("Properties of the peering (remoteVirtualNetwork, allowVirtualNetworkAccess, ...)."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data) ?? "ok";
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
      .join("; ");
    return errorResult(new Error(`Invalid input for tool: ${detail}`));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const listAllSchema = z.object({ subscriptionId, apiVersion }).strict();
  const listSchema = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();
  const getVnetSchema = z
    .object({ subscriptionId, resourceGroupName, virtualNetworkName, expand, apiVersion })
    .strict();
  const createVnetSchema = z
    .object({ subscriptionId, resourceGroupName, virtualNetworkName, body: virtualNetworkSchema, apiVersion })
    .strict();
  const updateTagsSchema = z
    .object({ subscriptionId, resourceGroupName, virtualNetworkName, body: tagsSchema, apiVersion })
    .strict();
  const deleteVnetSchema = z
    .object({ subscriptionId, resourceGroupName, virtualNetworkName, apiVersion })
    .strict();
  const checkIpSchema = z
    .object({ subscriptionId, resourceGroupName, virtualNetworkName, ipAddress, apiVersion })
    .strict();
  const listSubnetsSchema = z
    .object({ subscriptionId, resourceGroupName, virtualNetworkName, apiVersion })
    .strict();
  const getSubnetSchema = z
    .object({ subscriptionId, resourceGroupName, virtualNetworkName, subnetName, expand, apiVersion })
    .strict();
  const putSubnetSchema = z
    .object({ subscriptionId, resourceGroupName, virtualNetworkName, subnetName, body: subnetSchema, apiVersion })
    .strict();
  const deleteSubnetSchema = z
    .object({ subscriptionId, resourceGroupName, virtualNetworkName, subnetName, apiVersion })
    .strict();
  const listPeeringsSchema = z
    .object({ subscriptionId, resourceGroupName, virtualNetworkName, apiVersion })
    .strict();
  const getPeeringSchema = z
    .object({
      subscriptionId,
      resourceGroupName,
      virtualNetworkName,
      virtualNetworkPeeringName,
      apiVersion,
    })
    .strict();
  const putPeeringSchema = z
    .object({
      subscriptionId,
      resourceGroupName,
      virtualNetworkName,
      virtualNetworkPeeringName,
      body: peeringSchema,
      apiVersion,
    })
    .strict();
  const deletePeeringSchema = z
    .object({ subscriptionId, resourceGroupName, virtualNetworkName, virtualNetworkPeeringName, apiVersion })
    .strict();

  return [
    {
      name: "virtual_networks_list_all",
      description: "Gets all virtual networks in a subscription (GET .../providers/Microsoft.Network/virtualNetworks).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks",
      operationId: "VirtualNetworks_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (p): Promise<VirtualNetworkListResult> =>
          client.virtualNetworksListAll(p.subscriptionId, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "virtual_networks_list",
      description: "Gets all virtual networks in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks",
      operationId: "VirtualNetworks_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (p): Promise<VirtualNetworkListResult> =>
          client.virtualNetworksList(p.subscriptionId, p.resourceGroupName, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "virtual_networks_get",
      description: "Gets the specified virtual network by resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      operationId: "VirtualNetworks_Get",
      inputSchema: getVnetSchema,
      handler: (input) =>
        run(getVnetSchema, input, async (p): Promise<VirtualNetwork> =>
          client.virtualNetworksGet(p.subscriptionId, p.resourceGroupName, p.virtualNetworkName, {
            expand: p.expand,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "virtual_networks_create_or_update",
      description: "Creates or updates a virtual network in the specified resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      operationId: "VirtualNetworks_CreateOrUpdate",
      inputSchema: createVnetSchema,
      handler: (input) =>
        run(createVnetSchema, input, async (p): Promise<VirtualNetwork> =>
          client.virtualNetworksCreateOrUpdate(
            p.subscriptionId,
            p.resourceGroupName,
            p.virtualNetworkName,
            p.body,
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "virtual_networks_update_tags",
      description: "Updates virtual network tags.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      operationId: "VirtualNetworks_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (p): Promise<VirtualNetwork> =>
          client.virtualNetworksUpdateTags(
            p.subscriptionId,
            p.resourceGroupName,
            p.virtualNetworkName,
            p.body as TagsObject,
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "virtual_networks_delete",
      description: "Deletes the specified virtual network.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      operationId: "VirtualNetworks_Delete",
      inputSchema: deleteVnetSchema,
      handler: (input) =>
        run(deleteVnetSchema, input, async (p): Promise<void> =>
          client.virtualNetworksDelete(p.subscriptionId, p.resourceGroupName, p.virtualNetworkName, {
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "virtual_networks_check_ip_address_availability",
      description: "Checks whether a private IP address is available for use in a virtual network.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability",
      operationId: "VirtualNetworks_CheckIPAddressAvailability",
      inputSchema: checkIpSchema,
      handler: (input) =>
        run(checkIpSchema, input, async (p): Promise<IPAddressAvailabilityResult> =>
          client.virtualNetworksCheckIpAddressAvailability(
            p.subscriptionId,
            p.resourceGroupName,
            p.virtualNetworkName,
            p.ipAddress,
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "virtual_networks_list_usage",
      description: "Lists usage stats for the subnets of a virtual network.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/usages",
      operationId: "VirtualNetworks_ListUsage",
      inputSchema: listSubnetsSchema,
      handler: (input) =>
        run(listSubnetsSchema, input, async (p): Promise<VirtualNetworkListUsageResult> =>
          client.virtualNetworksListUsage(p.subscriptionId, p.resourceGroupName, p.virtualNetworkName, {
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "subnets_list",
      description: "Gets all subnets in a virtual network.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets",
      operationId: "Subnets_List",
      inputSchema: listSubnetsSchema,
      handler: (input) =>
        run(listSubnetsSchema, input, async (p): Promise<SubnetListResult> =>
          client.subnetsList(p.subscriptionId, p.resourceGroupName, p.virtualNetworkName, {
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "subnets_get",
      description: "Gets the specified subnet by virtual network and resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
      operationId: "Subnets_Get",
      inputSchema: getSubnetSchema,
      handler: (input) =>
        run(getSubnetSchema, input, async (p): Promise<Subnet> =>
          client.subnetsGet(p.subscriptionId, p.resourceGroupName, p.virtualNetworkName, p.subnetName, {
            expand: p.expand,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "subnets_create_or_update",
      description: "Creates or updates a subnet in the specified virtual network.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
      operationId: "Subnets_CreateOrUpdate",
      inputSchema: putSubnetSchema,
      handler: (input) =>
        run(putSubnetSchema, input, async (p): Promise<Subnet> =>
          client.subnetsCreateOrUpdate(
            p.subscriptionId,
            p.resourceGroupName,
            p.virtualNetworkName,
            p.subnetName,
            p.body,
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "subnets_delete",
      description: "Deletes the specified subnet.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
      operationId: "Subnets_Delete",
      inputSchema: deleteSubnetSchema,
      handler: (input) =>
        run(deleteSubnetSchema, input, async (p): Promise<void> =>
          client.subnetsDelete(p.subscriptionId, p.resourceGroupName, p.virtualNetworkName, p.subnetName, {
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "virtual_network_peerings_list",
      description: "Gets all virtual network peerings in a virtual network.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings",
      operationId: "VirtualNetworkPeerings_List",
      inputSchema: listPeeringsSchema,
      handler: (input) =>
        run(listPeeringsSchema, input, async (p): Promise<VirtualNetworkPeeringListResult> =>
          client.virtualNetworkPeeringsList(p.subscriptionId, p.resourceGroupName, p.virtualNetworkName, {
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "virtual_network_peerings_get",
      description: "Gets the specified virtual network peering.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
      operationId: "VirtualNetworkPeerings_Get",
      inputSchema: getPeeringSchema,
      handler: (input) =>
        run(getPeeringSchema, input, async (p): Promise<VirtualNetworkPeering> =>
          client.virtualNetworkPeeringsGet(
            p.subscriptionId,
            p.resourceGroupName,
            p.virtualNetworkName,
            p.virtualNetworkPeeringName,
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_peerings_create_or_update",
      description: "Creates or updates a peering in the specified virtual network.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
      operationId: "VirtualNetworkPeerings_CreateOrUpdate",
      inputSchema: putPeeringSchema,
      handler: (input) =>
        run(putPeeringSchema, input, async (p): Promise<VirtualNetworkPeering> =>
          client.virtualNetworkPeeringsCreateOrUpdate(
            p.subscriptionId,
            p.resourceGroupName,
            p.virtualNetworkName,
            p.virtualNetworkPeeringName,
            p.body,
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_peerings_delete",
      description: "Deletes the specified virtual network peering.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
      operationId: "VirtualNetworkPeerings_Delete",
      inputSchema: deletePeeringSchema,
      handler: (input) =>
        run(deletePeeringSchema, input, async (p): Promise<void> =>
          client.virtualNetworkPeeringsDelete(
            p.subscriptionId,
            p.resourceGroupName,
            p.virtualNetworkName,
            p.virtualNetworkPeeringName,
            { apiVersion: p.apiVersion }
          )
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
