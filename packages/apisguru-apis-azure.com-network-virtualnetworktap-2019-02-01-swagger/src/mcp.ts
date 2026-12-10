import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type TagsObject,
  type VirtualNetworkTap,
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

/** Semantic MCP server exposing every operation of the virtual network tap API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworktap-2019-02-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const tapNameSchema = z.string().min(1).describe("The name of the virtual network tap.");
const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, defaults to 2019-02-01.");

const tagsSchema = z
  .record(z.string())
  .describe("Resource tags applied to the virtual network tap.");

const tapResourceSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    tags: tagsSchema.optional(),
    etag: z.string().optional().describe("Unique read-only string that changes when the resource updates."),
    properties: z
      .object({
        destinationPort: z.number().int().optional().describe("The VXLAN destination port."),
        destinationNetworkInterfaceIPConfiguration: z
          .object({ id: z.string().optional() })
          .optional()
          .describe("Destination network interface IP configuration."),
        destinationLoadBalancerFrontEndIPConfiguration: z
          .object({ id: z.string().optional() })
          .optional()
          .describe("Destination load balancer front end IP configuration."),
      })
      .strict()
      .optional()
      .describe("Virtual Network Tap properties."),
  })
  .strict()
  .describe("Virtual Network Tap resource payload.");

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

const tapParamsShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  tapName: tapNameSchema,
  apiVersion: apiVersionSchema,
};

const getSchema = z.object(tapParamsShape).strict();
const deleteSchema = z.object(tapParamsShape).strict();
const updateTagsSchema = z
  .object({ ...tapParamsShape, tags: tagsSchema })
  .strict();
const createOrUpdateSchema = z
  .object({ ...tapParamsShape, resource: tapResourceSchema })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "{}" : JSON.stringify(data);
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

function toTagsObject(tags: Record<string, string>): TagsObject {
  return { tags };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "virtual_network_taps_list_all",
      description:
        "Gets all the VirtualNetworkTaps in a subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworkTaps.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworkTaps",
      operationId: "VirtualNetworkTaps_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, (parsed) =>
          client.listAll({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "virtual_network_taps_list_by_resource_group",
      description:
        "Gets all the VirtualNetworkTaps in a resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps",
      operationId: "VirtualNetworkTaps_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(listByResourceGroupSchema, input, (parsed) =>
          client.listByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_network_taps_get",
      description: "Gets information about the specified virtual network tap.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps/{tapName}",
      operationId: "VirtualNetworkTaps_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, (parsed) =>
          client.get({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            tapName: parsed.tapName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_network_taps_create_or_update",
      description: "Creates or updates a Virtual Network Tap (long running operation).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps/{tapName}",
      operationId: "VirtualNetworkTaps_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, (parsed) =>
          client.createOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              tapName: parsed.tapName,
              apiVersion: parsed.apiVersion,
            },
            parsed.resource as VirtualNetworkTap
          )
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
        run(updateTagsSchema, input, (parsed) =>
          client.updateTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              tapName: parsed.tapName,
              apiVersion: parsed.apiVersion,
            },
            toTagsObject(parsed.tags)
          )
        ),
    },
    {
      name: "virtual_network_taps_delete",
      description: "Deletes the specified virtual network tap (long running operation).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps/{tapName}",
      operationId: "VirtualNetworkTaps_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) => {
          await client.delete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            tapName: parsed.tapName,
            apiVersion: parsed.apiVersion,
          });
          return { deleted: true };
        }),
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
