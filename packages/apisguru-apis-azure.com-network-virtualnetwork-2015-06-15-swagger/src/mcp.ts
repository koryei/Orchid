import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Subnet,
  type SubnetListResult,
  type VirtualNetwork,
  type VirtualNetworkListResult,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetwork-2015-06-15-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; falls back to the client configuration");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const virtualNetworkNameSchema = z
  .string()
  .min(1)
  .describe("The name of the virtual network");

const subnetNameSchema = z.string().min(1).describe("The name of the subnet");

const expandSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Expands referenced resources");

const tagsSchema = z.record(z.string()).optional().describe("Resource tags");

const subnetPropertiesSchema = z
  .object({
    addressPrefix: z.string().optional().describe("The address prefix for the subnet"),
    provisioningState: z.string().optional().describe("The provisioning state of the resource"),
    networkSecurityGroup: z
      .object({ id: z.string().optional() })
      .optional()
      .describe("Reference to the network security group"),
    routeTable: z.object({ id: z.string().optional() }).optional().describe("Reference to the route table"),
  })
  .strict();

const subnetBodySchema = z
  .object({
    id: z.string().optional().describe("Resource identifier"),
    name: z.string().optional().describe("The name of the resource"),
    etag: z.string().optional().describe("A unique read-only string for the resource"),
    properties: subnetPropertiesSchema.optional(),
  })
  .strict();

const virtualNetworkBodySchema = z
  .object({
    id: z.string().optional().describe("Resource identifier"),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    tags: tagsSchema,
    etag: z.string().optional().describe("A unique read-only string for the resource"),
    properties: z
      .object({
        addressSpace: z
          .object({ addressPrefixes: z.array(z.string()).optional() })
          .strict()
          .optional()
          .describe("Address space of the virtual network"),
        dhcpOptions: z
          .object({ dnsServers: z.array(z.string()).optional() })
          .strict()
          .optional()
          .describe("DNS servers of the virtual network"),
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
        subnets: z.array(subnetBodySchema).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const listAllSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const listSchema = z
  .object({ resourceGroupName: resourceGroupNameSchema, subscriptionId: subscriptionIdSchema })
  .strict();

const getVirtualNetworkSchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    expand: expandSchema,
    subscriptionId: subscriptionIdSchema,
  })
  .strict();

const createVirtualNetworkSchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    body: virtualNetworkBodySchema.describe("Parameters supplied to the create or update operation"),
    subscriptionId: subscriptionIdSchema,
  })
  .strict();

const deleteVirtualNetworkSchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    subscriptionId: subscriptionIdSchema,
  })
  .strict();

const listSubnetsSchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    subscriptionId: subscriptionIdSchema,
  })
  .strict();

const getSubnetSchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    subnetName: subnetNameSchema,
    expand: expandSchema,
    subscriptionId: subscriptionIdSchema,
  })
  .strict();

const createSubnetSchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    subnetName: subnetNameSchema,
    body: subnetBodySchema.describe("Parameters supplied to the create or update subnet operation"),
    subscriptionId: subscriptionIdSchema,
  })
  .strict();

const deleteSubnetSchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    subnetName: subnetNameSchema,
    subscriptionId: subscriptionIdSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "OK" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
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
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualnetworks",
      operationId: "VirtualNetworks_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed): Promise<VirtualNetworkListResult> =>
          client.listAllVirtualNetworks({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "virtual_networks_list",
      description: "Gets all virtual networks in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualnetworks",
      operationId: "VirtualNetworks_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<VirtualNetworkListResult> =>
          client.listVirtualNetworks(parsed.resourceGroupName, { subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "virtual_networks_get",
      description: "Gets the specified virtual network by resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      operationId: "VirtualNetworks_Get",
      inputSchema: getVirtualNetworkSchema,
      handler: (input) =>
        run(getVirtualNetworkSchema, input, async (parsed): Promise<VirtualNetwork> =>
          client.getVirtualNetwork(parsed.resourceGroupName, parsed.virtualNetworkName, parsed.expand, {
            subscriptionId: parsed.subscriptionId,
          })
        ),
    },
    {
      name: "virtual_networks_create_or_update",
      description: "Creates or updates a virtual network in the specified resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      operationId: "VirtualNetworks_CreateOrUpdate",
      inputSchema: createVirtualNetworkSchema,
      handler: (input) =>
        run(createVirtualNetworkSchema, input, async (parsed): Promise<VirtualNetwork> =>
          client.createOrUpdateVirtualNetwork(
            parsed.resourceGroupName,
            parsed.virtualNetworkName,
            parsed.body as VirtualNetwork,
            { subscriptionId: parsed.subscriptionId }
          )
        ),
    },
    {
      name: "virtual_networks_delete",
      description: "Deletes the specified virtual network.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      operationId: "VirtualNetworks_Delete",
      inputSchema: deleteVirtualNetworkSchema,
      handler: (input) =>
        run(deleteVirtualNetworkSchema, input, async (parsed): Promise<void> =>
          client.deleteVirtualNetwork(parsed.resourceGroupName, parsed.virtualNetworkName, {
            subscriptionId: parsed.subscriptionId,
          })
        ),
    },
    {
      name: "subnets_list",
      description: "Gets all subnets in a virtual network.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualnetworks/{virtualNetworkName}/subnets",
      operationId: "Subnets_List",
      inputSchema: listSubnetsSchema,
      handler: (input) =>
        run(listSubnetsSchema, input, async (parsed): Promise<SubnetListResult> =>
          client.listSubnets(parsed.resourceGroupName, parsed.virtualNetworkName, {
            subscriptionId: parsed.subscriptionId,
          })
        ),
    },
    {
      name: "subnets_get",
      description: "Gets the specified subnet by virtual network and resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualnetworks/{virtualNetworkName}/subnets/{subnetName}",
      operationId: "Subnets_Get",
      inputSchema: getSubnetSchema,
      handler: (input) =>
        run(getSubnetSchema, input, async (parsed): Promise<Subnet> =>
          client.getSubnet(
            parsed.resourceGroupName,
            parsed.virtualNetworkName,
            parsed.subnetName,
            parsed.expand,
            { subscriptionId: parsed.subscriptionId }
          )
        ),
    },
    {
      name: "subnets_create_or_update",
      description: "Creates or updates a subnet in the specified virtual network.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualnetworks/{virtualNetworkName}/subnets/{subnetName}",
      operationId: "Subnets_CreateOrUpdate",
      inputSchema: createSubnetSchema,
      handler: (input) =>
        run(createSubnetSchema, input, async (parsed): Promise<Subnet> =>
          client.createOrUpdateSubnet(
            parsed.resourceGroupName,
            parsed.virtualNetworkName,
            parsed.subnetName,
            parsed.body as Subnet,
            { subscriptionId: parsed.subscriptionId }
          )
        ),
    },
    {
      name: "subnets_delete",
      description: "Deletes the specified subnet.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualnetworks/{virtualNetworkName}/subnets/{subnetName}",
      operationId: "Subnets_Delete",
      inputSchema: deleteSubnetSchema,
      handler: (input) =>
        run(deleteSubnetSchema, input, async (parsed): Promise<void> =>
          client.deleteSubnet(parsed.resourceGroupName, parsed.virtualNetworkName, parsed.subnetName, {
            subscriptionId: parsed.subscriptionId,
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
