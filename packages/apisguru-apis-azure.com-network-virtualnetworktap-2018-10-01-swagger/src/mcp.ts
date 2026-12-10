import { z } from "zod";
import {
  ApiError,
  VirtualNetworkTapClient,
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

/** Semantic MCP server exposing every operation of the Azure Virtual Network Tap API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworktap-2018-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group.");
const tapNameSchema = z.string().min(1).describe("The name of the virtual network tap.");

const tagsObjectSchema: z.ZodType<TagsObject> = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

const subResourceSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
  })
  .strict();

const networkInterfaceIpConfigurationSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    etag: z.string().optional().describe("Resource etag."),
  })
  .strict();

const networkInterfaceTapConfigurationSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    etag: z.string().optional().describe("Resource etag."),
  })
  .strict();

const virtualNetworkTapPropertiesSchema = z
  .object({
    destinationLoadBalancerFrontEndIPConfiguration: subResourceSchema
      .optional()
      .describe("The reference to the private IP Address on the internal Load Balancer that will receive the tap."),
    destinationNetworkInterfaceIPConfiguration: networkInterfaceIpConfigurationSchema
      .optional()
      .describe("The reference to the private IP address of the collector nic that will receive the tap."),
    destinationPort: z
      .number()
      .int()
      .optional()
      .describe("The VXLAN destination port that will receive the tapped traffic."),
    networkInterfaceTapConfigurations: z
      .array(networkInterfaceTapConfigurationSchema)
      .optional()
      .describe("Specifies the list of resource IDs for the network interface IP configuration that needs to be tapped."),
    provisioningState: z
      .string()
      .optional()
      .describe("The provisioning state of the virtual network tap."),
    resourceGuid: z.string().optional().describe("The resourceGuid property of the virtual network tap."),
  })
  .strict();

const virtualNetworkTapSchema: z.ZodType<VirtualNetworkTap> = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
    etag: z
      .string()
      .optional()
      .describe("Gets a unique read-only string that changes whenever the resource is updated."),
    properties: virtualNetworkTapPropertiesSchema
      .optional()
      .describe("Virtual Network Tap properties."),
  })
  .strict();

const listAllSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const listByResourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const tapKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    tapName: tapNameSchema,
  })
  .strict();

const updateTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    tapName: tapNameSchema,
    body: tagsObjectSchema.describe("Parameters supplied to update VirtualNetworkTap tags."),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    tapName: tapNameSchema,
    body: virtualNetworkTapSchema.describe("Parameters supplied to the create or update virtual network tap operation."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: VirtualNetworkTapClient): readonly McpTool[] {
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
      description: "Gets all the VirtualNetworkTaps in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps",
      operationId: "VirtualNetworkTaps_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<VirtualNetworkTapListResult> =>
            client.listByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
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
            client.get(parsed.subscriptionId, parsed.resourceGroupName, parsed.tapName)
        ),
    },
    {
      name: "virtual_network_taps_create_or_update",
      description: "Creates or updates a Virtual Network Tap.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps/{tapName}",
      operationId: "VirtualNetworkTaps_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<VirtualNetworkTap> =>
            client.createOrUpdate(parsed.subscriptionId, parsed.resourceGroupName, parsed.tapName, parsed.body)
        ),
    },
    {
      name: "virtual_network_taps_update_tags",
      description: "Updates the tags of an existing VirtualNetworkTap.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps/{tapName}",
      operationId: "VirtualNetworkTaps_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(
          updateTagsSchema,
          input,
          async (parsed): Promise<VirtualNetworkTap> =>
            client.updateTags(parsed.subscriptionId, parsed.resourceGroupName, parsed.tapName, parsed.body)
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
        run(tapKeySchema, input, async (parsed): Promise<null> => {
          await client.delete(parsed.subscriptionId, parsed.resourceGroupName, parsed.tapName);
          return null;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: VirtualNetworkTapClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new VirtualNetworkTapClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new VirtualNetworkTapClient());
