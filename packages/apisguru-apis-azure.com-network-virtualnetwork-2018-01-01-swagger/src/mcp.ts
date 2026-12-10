import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type IPAddressAvailabilityResult,
  type ListResult,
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

/** Semantic MCP server exposing every operation of the virtual network API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetwork-2018-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const tagsSchema = z.record(z.string()).describe("Resource tags as a string map");
const subnetsSchema = z.array(z.object({ id: z.string().optional(), name: z.string().optional() }).passthrough());

const tagsObjectSchema = z
  .object({ tags: tagsSchema.optional() })
  .strict()
  .describe("Tags object for patch operations");

const virtualNetworkSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    tags: tagsSchema.optional(),
    properties: z
      .object({
        addressSpace: z.object({ addressPrefixes: z.array(z.string()).optional() }).optional(),
        dhcpOptions: z.object({ dnsServers: z.array(z.string()).optional() }).optional(),
        enableDdosProtection: z.boolean().optional(),
        enableVmProtection: z.boolean().optional(),
        subnets: subnetsSchema.optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough()
  .describe("Virtual network resource payload");

const subnetSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        addressPrefix: z.string().optional(),
        serviceEndpoints: z
          .array(z.object({ service: z.string().optional(), locations: z.array(z.string()).optional() }).passthrough())
          .optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough()
  .describe("Subnet resource payload");

const peeringSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        allowForwardedTraffic: z.boolean().optional(),
        allowGatewayTransit: z.boolean().optional(),
        allowVirtualNetworkAccess: z.boolean().optional(),
        useRemoteGateways: z.boolean().optional(),
        remoteVirtualNetwork: z.object({ id: z.string().optional() }).optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough()
  .describe("Virtual network peering payload");

const resourceGroup = z.string().min(1).describe("The name of the resource group");
const virtualNetworkName = z.string().min(1).describe("The name of the virtual network");
const subnetName = z.string().min(1).describe("The name of the subnet");
const peeringName = z.string().min(1).describe("The name of the virtual network peering");

const listAllSchema = z.object({}).strict();
const resourceGroupSchema = z.object({ resourceGroupName: resourceGroup }).strict();
const networkSchema = z.object({ resourceGroupName: resourceGroup, virtualNetworkName }).strict();
const subnetSchemaInput = z.object({ resourceGroupName: resourceGroup, virtualNetworkName, subnetName }).strict();
const peeringSchemaInput = z
  .object({ resourceGroupName: resourceGroup, virtualNetworkName, virtualNetworkPeeringName: peeringName })
  .strict();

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
        run(listAllSchema, input, (): Promise<ListResult<VirtualNetwork>> => client.listAllVirtualNetworks()),
    },
    {
      name: "virtual_networks_list",
      description: "Gets all virtual networks in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks",
      operationId: "VirtualNetworks_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, (parsed): Promise<ListResult<VirtualNetwork>> =>
          client.listVirtualNetworks(parsed.resourceGroupName)
        ),
    },
    {
      name: "virtual_networks_delete",
      description: "Deletes the specified virtual network.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      operationId: "VirtualNetworks_Delete",
      inputSchema: networkSchema,
      handler: (input) =>
        run(networkSchema, input, async (parsed): Promise<string> => {
          await client.deleteVirtualNetwork(parsed.resourceGroupName, parsed.virtualNetworkName);
          return "deleted";
        }),
    },
    {
      name: "virtual_networks_get",
      description: "Gets the specified virtual network by resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      operationId: "VirtualNetworks_Get",
      inputSchema: networkSchema,
      handler: (input) =>
        run(networkSchema, input, (parsed): Promise<VirtualNetwork> =>
          client.getVirtualNetwork(parsed.resourceGroupName, parsed.virtualNetworkName)
        ),
    },
    {
      name: "virtual_networks_update_tags",
      description: "Updates a virtual network tags.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      operationId: "VirtualNetworks_UpdateTags",
      inputSchema: networkSchema.extend({ body: tagsObjectSchema }),
      handler: (input) =>
        run(networkSchema.extend({ body: tagsObjectSchema }), input, (parsed): Promise<VirtualNetwork> =>
          client.updateVirtualNetworkTags(
            parsed.resourceGroupName,
            parsed.virtualNetworkName,
            parsed.body as TagsObject
          )
        ),
    },
    {
      name: "virtual_networks_create_or_update",
      description: "Creates or updates a virtual network in the specified resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      operationId: "VirtualNetworks_CreateOrUpdate",
      inputSchema: networkSchema.extend({ body: virtualNetworkSchema }),
      handler: (input) =>
        run(networkSchema.extend({ body: virtualNetworkSchema }), input, (parsed): Promise<VirtualNetwork> =>
          client.createOrUpdateVirtualNetwork(
            parsed.resourceGroupName,
            parsed.virtualNetworkName,
            parsed.body as VirtualNetwork
          )
        ),
    },
    {
      name: "virtual_networks_check_ip_address_availability",
      description: "Checks whether a private IP address is available for use.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability",
      operationId: "VirtualNetworks_CheckIPAddressAvailability",
      inputSchema: networkSchema.extend({ ipAddress: z.string().optional() }),
      handler: (input) =>
        run(
          networkSchema.extend({ ipAddress: z.string().optional() }),
          input,
          (parsed): Promise<IPAddressAvailabilityResult> =>
            client.checkIPAddressAvailability(parsed.resourceGroupName, parsed.virtualNetworkName, parsed.ipAddress)
        ),
    },
    {
      name: "subnets_list",
      description: "Gets all subnets in a virtual network.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets",
      operationId: "Subnets_List",
      inputSchema: networkSchema,
      handler: (input) =>
        run(networkSchema, input, (parsed): Promise<ListResult<Subnet>> =>
          client.listSubnets(parsed.resourceGroupName, parsed.virtualNetworkName)
        ),
    },
    {
      name: "subnets_delete",
      description: "Deletes the specified subnet.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
      operationId: "Subnets_Delete",
      inputSchema: subnetSchemaInput,
      handler: (input) =>
        run(subnetSchemaInput, input, async (parsed): Promise<string> => {
          await client.deleteSubnet(parsed.resourceGroupName, parsed.virtualNetworkName, parsed.subnetName);
          return "deleted";
        }),
    },
    {
      name: "subnets_get",
      description: "Gets the specified subnet by virtual network and resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
      operationId: "Subnets_Get",
      inputSchema: subnetSchemaInput,
      handler: (input) =>
        run(subnetSchemaInput, input, (parsed): Promise<Subnet> =>
          client.getSubnet(parsed.resourceGroupName, parsed.virtualNetworkName, parsed.subnetName)
        ),
    },
    {
      name: "subnets_create_or_update",
      description: "Creates or updates a subnet in the specified virtual network.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
      operationId: "Subnets_CreateOrUpdate",
      inputSchema: subnetSchemaInput.extend({ body: subnetSchema }),
      handler: (input) =>
        run(
          subnetSchemaInput.extend({ body: subnetSchema }),
          input,
          (parsed): Promise<Subnet> =>
            client.createOrUpdateSubnet(
              parsed.resourceGroupName,
              parsed.virtualNetworkName,
              parsed.subnetName,
              parsed.body as Subnet
            )
        ),
    },
    {
      name: "virtual_networks_list_usage",
      description: "Lists usage stats for a virtual network.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/usages",
      operationId: "VirtualNetworks_ListUsage",
      inputSchema: networkSchema,
      handler: (input) =>
        run(networkSchema, input, (parsed): Promise<ListResult<VirtualNetworkUsage>> =>
          client.listVirtualNetworkUsage(parsed.resourceGroupName, parsed.virtualNetworkName)
        ),
    },
    {
      name: "virtual_network_peerings_list",
      description: "Gets all virtual network peerings in a virtual network.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings",
      operationId: "VirtualNetworkPeerings_List",
      inputSchema: networkSchema,
      handler: (input) =>
        run(networkSchema, input, (parsed): Promise<ListResult<VirtualNetworkPeering>> =>
          client.listVirtualNetworkPeerings(parsed.resourceGroupName, parsed.virtualNetworkName)
        ),
    },
    {
      name: "virtual_network_peerings_delete",
      description: "Deletes the specified virtual network peering.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
      operationId: "VirtualNetworkPeerings_Delete",
      inputSchema: peeringSchemaInput,
      handler: (input) =>
        run(peeringSchemaInput, input, async (parsed): Promise<string> => {
          await client.deleteVirtualNetworkPeering(
            parsed.resourceGroupName,
            parsed.virtualNetworkName,
            parsed.virtualNetworkPeeringName
          );
          return "deleted";
        }),
    },
    {
      name: "virtual_network_peerings_get",
      description: "Gets the specified virtual network peering.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
      operationId: "VirtualNetworkPeerings_Get",
      inputSchema: peeringSchemaInput,
      handler: (input) =>
        run(peeringSchemaInput, input, (parsed): Promise<VirtualNetworkPeering> =>
          client.getVirtualNetworkPeering(
            parsed.resourceGroupName,
            parsed.virtualNetworkName,
            parsed.virtualNetworkPeeringName
          )
        ),
    },
    {
      name: "virtual_network_peerings_create_or_update",
      description: "Creates or updates a peering in the specified virtual network.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
      operationId: "VirtualNetworkPeerings_CreateOrUpdate",
      inputSchema: peeringSchemaInput.extend({ body: peeringSchema }),
      handler: (input) =>
        run(
          peeringSchemaInput.extend({ body: peeringSchema }),
          input,
          (parsed): Promise<VirtualNetworkPeering> =>
            client.createOrUpdateVirtualNetworkPeering(
              parsed.resourceGroupName,
              parsed.virtualNetworkName,
              parsed.virtualNetworkPeeringName,
              parsed.body as VirtualNetworkPeering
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
