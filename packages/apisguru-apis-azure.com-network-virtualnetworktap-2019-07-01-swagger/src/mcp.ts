import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type TagsObject,
  type VirtualNetworkTap,
  type VirtualNetworkTapListResult,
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

/** Semantic MCP server exposing every operation of the Virtual Network Tap API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworktap-2019-07-01-swagger";
const SERVER_VERSION = "2019-07-01";

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)");
const resourceGroupName = z.string().min(1).describe("The name of the Azure resource group");
const tapName = z.string().min(1).describe("The name of the virtual network tap");

const subResource = z.object({ id: z.string().optional() }).strict();

const tapProperties = z
  .object({
    destinationLoadBalancerFrontEndIPConfiguration: subResource.optional(),
    destinationNetworkInterfaceIPConfiguration: subResource.optional(),
    destinationPort: z.number().int().describe("The VXLAN destination port that will receive the tapped traffic"),
    networkInterfaceTapConfigurations: z.array(subResource).optional(),
    provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
    resourceGuid: z.string().optional(),
  })
  .strict();

const tapResource = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: tapProperties.optional(),
  })
  .strict();

const tagsObject = z.object({ tags: z.record(z.string()).optional() }).strict();

const listAllSchema = z.object({ subscriptionId }).strict();
const listByResourceGroupSchema = z.object({ subscriptionId, resourceGroupName }).strict();
const tapKeySchema = z.object({ subscriptionId, resourceGroupName, tapName }).strict();
const updateTagsSchema = z.object({ subscriptionId, resourceGroupName, tapName, body: tagsObject }).strict();
const createOrUpdateSchema = z.object({ subscriptionId, resourceGroupName, tapName, body: tapResource }).strict();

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
      name: "virtual_network_taps_list_all",
      description: "Gets all the VirtualNetworkTaps in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworkTaps",
      operationId: "VirtualNetworkTaps_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(
          listAllSchema,
          input,
          async (parsed): Promise<VirtualNetworkTapListResult> => client.listAll(parsed.subscriptionId)
        ),
    },
    {
      name: "virtual_network_taps_list_by_resource_group",
      description: "Gets all the VirtualNetworkTaps in a resource group of a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps",
      operationId: "VirtualNetworkTaps_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<VirtualNetworkTapListResult> =>
            client.listByResourceGroup(parsed.resourceGroupName, parsed.subscriptionId)
        ),
    },
    {
      name: "virtual_network_taps_delete",
      description: "Deletes the specified virtual network tap.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps/{tapName}",
      operationId: "VirtualNetworkTaps_Delete",
      inputSchema: tapKeySchema,
      handler: (input) =>
        run(tapKeySchema, input, async (parsed): Promise<void> => {
          await client.deleteTap(parsed.resourceGroupName, parsed.tapName, parsed.subscriptionId);
        }),
    },
    {
      name: "virtual_network_taps_get",
      description: "Gets information about the specified virtual network tap.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps/{tapName}",
      operationId: "VirtualNetworkTaps_Get",
      inputSchema: tapKeySchema,
      handler: (input) =>
        run(
          tapKeySchema,
          input,
          async (parsed): Promise<VirtualNetworkTap> =>
            client.getTap(parsed.resourceGroupName, parsed.tapName, parsed.subscriptionId)
        ),
    },
    {
      name: "virtual_network_taps_update_tags",
      description: "Updates the tags of an existing virtual network tap.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps/{tapName}",
      operationId: "VirtualNetworkTaps_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(
          updateTagsSchema,
          input,
          async (parsed): Promise<VirtualNetworkTap> =>
            client.updateTags(
              parsed.resourceGroupName,
              parsed.tapName,
              parsed.body as TagsObject,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "virtual_network_taps_create_or_update",
      description: "Creates or updates a virtual network tap.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps/{tapName}",
      operationId: "VirtualNetworkTaps_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<VirtualNetworkTap> =>
            client.createOrUpdate(
              parsed.resourceGroupName,
              parsed.tapName,
              parsed.body as VirtualNetworkTap,
              parsed.subscriptionId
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
