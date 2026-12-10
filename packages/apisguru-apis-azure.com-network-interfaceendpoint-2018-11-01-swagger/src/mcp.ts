import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type InterfaceEndpoint,
  type InterfaceEndpointListResult,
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

/** Semantic MCP server exposing every operation of the API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-interfaceendpoint-2018-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/interfaceEndpoints";
const RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/interfaceEndpoints";
const RESOURCE_PATH = `${RESOURCE_GROUP_PATH}/{interfaceEndpointName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const interfaceEndpointNameSchema = z.string().min(1).describe("The name of the interface endpoint.");

const interfaceEndpointSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        endpointService: z.object({ id: z.string().optional() }).optional(),
        fqdn: z.string().optional(),
        owner: z.string().optional(),
        provisioningState: z.string().optional(),
        subnet: z.object({ id: z.string().optional() }).optional(),
        networkInterfaces: z.array(z.object({ id: z.string().optional() })).optional(),
      })
      .optional(),
  })
  .strict()
  .describe("Interface endpoint resource payload.");

const listBySubscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const listSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const getSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    interfaceEndpointName: interfaceEndpointNameSchema,
    expand: z.string().optional().describe("Expands referenced resources."),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    interfaceEndpointName: interfaceEndpointNameSchema,
    body: interfaceEndpointSchema,
  })
  .strict();

const deleteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    interfaceEndpointName: interfaceEndpointNameSchema,
  })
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "interface_endpoints_list_by_subscription",
      description:
        "Gets all interface endpoints in a subscription. GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/interfaceEndpoints",
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "InterfaceEndpoints_ListBySubscription",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(
          listBySubscriptionSchema,
          input,
          async (parsed): Promise<InterfaceEndpointListResult> =>
            client.listBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "interface_endpoints_list",
      description:
        "Gets all interface endpoints in a resource group. GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/interfaceEndpoints",
      method: "GET",
      path: RESOURCE_GROUP_PATH,
      operationId: "InterfaceEndpoints_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<InterfaceEndpointListResult> =>
            client.list(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "interface_endpoints_get",
      description:
        "Gets the specified interface endpoint by resource group. GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/interfaceEndpoints/{interfaceEndpointName}",
      method: "GET",
      path: RESOURCE_PATH,
      operationId: "InterfaceEndpoints_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(
          getSchema,
          input,
          async (parsed): Promise<InterfaceEndpoint> =>
            client.get({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              interfaceEndpointName: parsed.interfaceEndpointName,
              expand: parsed.expand,
            })
        ),
    },
    {
      name: "interface_endpoints_create_or_update",
      description:
        "Creates or updates an interface endpoint in the specified resource group. PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/interfaceEndpoints/{interfaceEndpointName}",
      method: "PUT",
      path: RESOURCE_PATH,
      operationId: "InterfaceEndpoints_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<InterfaceEndpoint> =>
            client.createOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                interfaceEndpointName: parsed.interfaceEndpointName,
              },
              parsed.body as InterfaceEndpoint
            )
        ),
    },
    {
      name: "interface_endpoints_delete",
      description:
        "Deletes the specified interface endpoint. DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/interfaceEndpoints/{interfaceEndpointName}",
      method: "DELETE",
      path: RESOURCE_PATH,
      operationId: "InterfaceEndpoints_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.delete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            interfaceEndpointName: parsed.interfaceEndpointName,
          });
          return `Deleted interface endpoint ${parsed.interfaceEndpointName}`;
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
