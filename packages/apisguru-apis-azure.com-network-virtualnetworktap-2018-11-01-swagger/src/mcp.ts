import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworktap-2018-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const LIST_ALL_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworkTaps";
const LIST_BY_RG_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps";
const TAP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps/{tapName}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-11-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const tapNameSchema = z.string().min(1).describe("The name of the virtual network tap");

const tagsSchema = z
  .record(z.string())
  .describe("Resource tags as a map of string keys to string values");

const virtualNetworkTapSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional().describe("Resource name"),
    etag: z.string().optional().describe("Unique read-only string that changes on update"),
    tags: tagsSchema.optional(),
    type: z.string().optional().describe("Resource type"),
    properties: z
      .object({
        destinationLoadBalancerFrontEndIPConfiguration: z
          .object({ id: z.string().optional() })
          .optional()
          .describe("Frontend IP configuration of the destination load balancer"),
        destinationNetworkInterfaceIPConfiguration: z
          .object({ id: z.string().optional() })
          .optional()
          .describe("IP configuration of the destination network interface"),
        destinationPort: z
          .number()
          .int()
          .optional()
          .describe("The VXLAN destination port that will receive the tapped traffic"),
        networkInterfaceTapConfigurations: z
          .array(z.object({ id: z.string().optional() }))
          .optional()
          .describe("Resource IDs of the network interface IP configurations to tap"),
        provisioningState: z.string().optional().describe("Provisioning state of the tap"),
        resourceGuid: z.string().optional().describe("The resourceGuid property of the tap"),
      })
      .optional()
      .describe("Virtual Network Tap properties"),
  })
  .describe("Virtual Network Tap resource payload");

const listAllSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const tapSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    tapName: tapNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    tapName: tapNameSchema,
    apiVersion: apiVersionSchema,
    body: virtualNetworkTapSchema,
  })
  .strict();

const updateTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    tapName: tapNameSchema,
    apiVersion: apiVersionSchema,
    body: z
      .object({ tags: tagsSchema.optional() })
      .describe("Tags object for patch operations")
      .strict(),
  })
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
      description: `Gets all the VirtualNetworkTaps in a subscription from GET ${LIST_ALL_PATH}.`,
      method: "GET",
      path: LIST_ALL_PATH,
      operationId: "VirtualNetworkTaps_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed): Promise<VirtualNetworkTapListResult> =>
          client.virtualNetworkTapsListAll({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_network_taps_list_by_resource_group",
      description: `Gets all the VirtualNetworkTaps in a resource group from GET ${LIST_BY_RG_PATH}.`,
      method: "GET",
      path: LIST_BY_RG_PATH,
      operationId: "VirtualNetworkTaps_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(listByResourceGroupSchema, input, async (parsed): Promise<VirtualNetworkTapListResult> =>
          client.virtualNetworkTapsListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_network_taps_get",
      description: `Gets information about the specified virtual network tap from GET ${TAP_PATH}.`,
      method: "GET",
      path: TAP_PATH,
      operationId: "VirtualNetworkTaps_Get",
      inputSchema: tapSchema,
      handler: (input) =>
        run(tapSchema, input, async (parsed): Promise<VirtualNetworkTap> =>
          client.virtualNetworkTapsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            tapName: parsed.tapName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_network_taps_create_or_update",
      description: `Creates or updates a Virtual Network Tap from PUT ${TAP_PATH}.`,
      method: "PUT",
      path: TAP_PATH,
      operationId: "VirtualNetworkTaps_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<VirtualNetworkTap> =>
          client.virtualNetworkTapsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            tapName: parsed.tapName,
            apiVersion: parsed.apiVersion,
            body: parsed.body as VirtualNetworkTap,
          })
        ),
    },
    {
      name: "virtual_network_taps_update_tags",
      description: `Updates VirtualNetworkTap tags from PATCH ${TAP_PATH}.`,
      method: "PATCH",
      path: TAP_PATH,
      operationId: "VirtualNetworkTaps_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<VirtualNetworkTap> =>
          client.virtualNetworkTapsUpdateTags({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            tapName: parsed.tapName,
            apiVersion: parsed.apiVersion,
            body: { tags: parsed.body.tags },
          })
        ),
    },
    {
      name: "virtual_network_taps_delete",
      description: `Deletes the specified virtual network tap from DELETE ${TAP_PATH}.`,
      method: "DELETE",
      path: TAP_PATH,
      operationId: "VirtualNetworkTaps_Delete",
      inputSchema: tapSchema,
      handler: (input) =>
        run(tapSchema, input, async (parsed): Promise<VirtualNetworkTap | undefined> =>
          client.virtualNetworkTapsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            tapName: parsed.tapName,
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
