import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type NatGateway,
  type NatGatewayListResult,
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

/** Semantic MCP server exposing every operation of the Azure Nat Gateways API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-natgateway-2019-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The subscription credentials which uniquely identify the Microsoft Azure subscription."),
    apiVersion: z.string().min(1).optional().describe("Client API version, defaults to 2019-07-01."),
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The subscription credentials which uniquely identify the Microsoft Azure subscription."),
    resourceGroupName: z.string().min(1).describe("The name of the resource group."),
    apiVersion: z.string().min(1).optional().describe("Client API version, defaults to 2019-07-01."),
  })
  .strict();

const gatewayTargetSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The subscription credentials which uniquely identify the Microsoft Azure subscription."),
    resourceGroupName: z.string().min(1).describe("The name of the resource group."),
    natGatewayName: z.string().min(1).describe("The name of the nat gateway."),
    apiVersion: z.string().min(1).optional().describe("Client API version, defaults to 2019-07-01."),
  })
  .strict();

const getSchema = gatewayTargetSchema
  .extend({ expand: z.string().min(1).optional().describe("Expands referenced resources.") })
  .strict();

const tagsSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags to apply."),
  })
  .strict();

const natGatewaySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    zones: z.array(z.string()).optional(),
    sku: z.object({ name: z.string().optional() }).strict().optional(),
    properties: z
      .object({
        idleTimeoutInMinutes: z.number().int().optional(),
        provisioningState: z.string().optional(),
        publicIpAddresses: z.array(z.object({ id: z.string().optional() }).strict()).optional(),
        publicIpPrefixes: z.array(z.object({ id: z.string().optional() }).strict()).optional(),
        resourceGuid: z.string().optional(),
        subnets: z.array(z.object({ id: z.string().optional() }).strict()).optional(),
      })
      .strict()
      .optional(),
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
      name: "nat_gateways_list_all",
      description: "Gets all the Nat Gateways in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/natGateways",
      operationId: "NatGateways_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<NatGatewayListResult> =>
          client.natGatewaysListAll(parsed)
        ),
    },
    {
      name: "nat_gateways_list",
      description: "Gets all nat gateways in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/natGateways",
      operationId: "NatGateways_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<NatGatewayListResult> =>
          client.natGatewaysList(parsed)
        ),
    },
    {
      name: "nat_gateways_get",
      description: "Gets the specified nat gateway in a specified resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/natGateways/{natGatewayName}",
      operationId: "NatGateways_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<NatGateway> => client.natGatewaysGet(parsed)),
    },
    {
      name: "nat_gateways_create_or_update",
      description: "Creates or updates a nat gateway.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/natGateways/{natGatewayName}",
      operationId: "NatGateways_CreateOrUpdate",
      inputSchema: gatewayTargetSchema.extend({ body: natGatewaySchema }).strict(),
      handler: (input) =>
        run(
          gatewayTargetSchema.extend({ body: natGatewaySchema }).strict(),
          input,
          async (parsed): Promise<NatGateway> =>
            client.natGatewaysCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                natGatewayName: parsed.natGatewayName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "nat_gateways_update_tags",
      description: "Updates nat gateway tags.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/natGateways/{natGatewayName}",
      operationId: "NatGateways_UpdateTags",
      inputSchema: gatewayTargetSchema.extend({ body: tagsSchema }).strict(),
      handler: (input) =>
        run(
          gatewayTargetSchema.extend({ body: tagsSchema }).strict(),
          input,
          async (parsed): Promise<NatGateway> =>
            client.natGatewaysUpdateTags(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                natGatewayName: parsed.natGatewayName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "nat_gateways_delete",
      description: "Deletes the specified nat gateway.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/natGateways/{natGatewayName}",
      operationId: "NatGateways_Delete",
      inputSchema: gatewayTargetSchema,
      handler: (input) =>
        run(gatewayTargetSchema, input, async (parsed): Promise<void> => {
          await client.natGatewaysDelete(parsed);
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
