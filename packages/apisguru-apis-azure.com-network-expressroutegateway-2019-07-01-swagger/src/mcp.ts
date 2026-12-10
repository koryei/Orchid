import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CallOptions,
  type ClientOptions,
  type ExpressRouteConnection,
  type ExpressRouteGateway,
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

/** Semantic MCP server exposing every operation of the ExpressRoute Gateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutegateway-2019-07-01-swagger";
const SERVER_VERSION = "2019-07-01";

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the client subscription when omitted");
const apiVersion = z.string().min(1).optional().describe("Azure API version, defaults to 2019-07-01");
const resourceGroupName = z.string().min(1).describe("Name of the resource group");
const expressRouteGatewayName = z.string().min(1).describe("Name of the ExpressRoute gateway");
const connectionName = z.string().min(1).describe("Name of the ExpressRoute connection subresource");
const operationUrl = z
  .string()
  .url()
  .optional()
  .describe("Azure-AsyncOperation or Location URL of a long-running operation to poll");
const maxPollAttempts = z.number().int().positive().max(1_000).optional().describe("Maximum poll attempts");
const pollIntervalMs = z.number().int().nonnegative().max(60_000).optional().describe("Delay between polls in ms");

const gatewaySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    properties: z
      .object({
        autoScaleConfiguration: z
          .object({
            bounds: z
              .object({ max: z.number().int().optional(), min: z.number().int().optional() })
              .strict()
              .optional(),
          })
          .strict()
          .optional(),
        virtualHub: z.object({ id: z.string().optional() }).strict().describe("Virtual hub of the gateway"),
      })
      .strict()
      .optional(),
  })
  .strict();

const connectionSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().min(1).describe("Name of the connection"),
    properties: z
      .object({
        authorizationKey: z.string().optional().describe("Authorization key of the ExpressRoute circuit"),
        expressRouteCircuitPeering: z
          .object({ id: z.string().optional() })
          .strict()
          .describe("ExpressRoute circuit peering to connect"),
        routingWeight: z.number().int().optional().describe("Routing weight of the connection"),
      })
      .strict()
      .optional(),
  })
  .strict();

const subscriptionScope = z.object({ subscriptionId, apiVersion }).strict();
const resourceGroupScope = z.object({ subscriptionId, apiVersion, resourceGroupName }).strict();
const gatewayScope = z.object({ subscriptionId, apiVersion, resourceGroupName, expressRouteGatewayName }).strict();
const connectionScope = gatewayScope.extend({ connectionName }).strict();
const gatewayMutation = gatewayScope.extend({ body: gatewaySchema, operationUrl, maxPollAttempts, pollIntervalMs }).strict();
const connectionMutation = connectionScope
  .extend({ body: connectionSchema, operationUrl, maxPollAttempts, pollIntervalMs })
  .strict();
const gatewayDeletion = gatewayScope.extend({ operationUrl, maxPollAttempts, pollIntervalMs }).strict();
const connectionDeletion = connectionScope.extend({ operationUrl, maxPollAttempts, pollIntervalMs }).strict();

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

interface Scope {
  subscriptionId?: string;
  apiVersion?: string;
}

function callOptions(scope: Scope): CallOptions {
  const options: CallOptions = {};
  if (scope.subscriptionId !== undefined) {
    options.subscriptionId = scope.subscriptionId;
  }
  if (scope.apiVersion !== undefined) {
    options.apiVersion = scope.apiVersion;
  }
  return options;
}

interface LongRunning extends Scope {
  operationUrl?: string;
  maxPollAttempts?: number;
  pollIntervalMs?: number;
}

async function settle(client: OrchidClient, scope: LongRunning): Promise<{ status: string }> {
  if (scope.operationUrl === undefined) {
    return { status: "Accepted" };
  }
  const status = await client.pollOperation(
    scope.operationUrl,
    callOptions(scope),
    scope.maxPollAttempts ?? 60,
    scope.pollIntervalMs ?? 1_000
  );
  return { status };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "express_route_gateways_list_by_subscription",
      description:
        "Lists ExpressRoute gateways under a given subscription. Returns the ExpressRouteGatewayList envelope.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteGateways",
      operationId: "ExpressRouteGateways_ListBySubscription",
      inputSchema: subscriptionScope,
      handler: (input) =>
        run(subscriptionScope, input, async (parsed) => client.listGatewaysBySubscription(callOptions(parsed))),
    },
    {
      name: "express_route_gateways_list_by_resource_group",
      description: "Lists ExpressRoute gateways in a given resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways",
      operationId: "ExpressRouteGateways_ListByResourceGroup",
      inputSchema: resourceGroupScope,
      handler: (input) =>
        run(resourceGroupScope, input, async (parsed) =>
          client.listGatewaysByResourceGroup(parsed.resourceGroupName, callOptions(parsed))
        ),
    },
    {
      name: "express_route_gateways_delete",
      description:
        "Deletes the specified ExpressRoute gateway in a resource group. Polls the long-running operation when an operationUrl is supplied.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}",
      operationId: "ExpressRouteGateways_Delete",
      inputSchema: gatewayDeletion,
      handler: (input) =>
        run(gatewayDeletion, input, async (parsed) => {
          await client.deleteGateway(parsed.resourceGroupName, parsed.expressRouteGatewayName, callOptions(parsed));
          return settle(client, parsed);
        }),
    },
    {
      name: "express_route_gateways_get",
      description: "Fetches the details of an ExpressRoute gateway in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}",
      operationId: "ExpressRouteGateways_Get",
      inputSchema: gatewayScope,
      handler: (input) =>
        run(gatewayScope, input, async (parsed) =>
          client.getGateway(parsed.resourceGroupName, parsed.expressRouteGatewayName, callOptions(parsed))
        ),
    },
    {
      name: "express_route_gateways_create_or_update",
      description:
        "Creates or updates an ExpressRoute gateway in a specified resource group, optionally polling the long-running operation.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}",
      operationId: "ExpressRouteGateways_CreateOrUpdate",
      inputSchema: gatewayMutation,
      handler: (input) =>
        run(gatewayMutation, input, async (parsed) => {
          const gateway: ExpressRouteGateway = parsed.body;
          const result = await client.createOrUpdateGateway(
            parsed.resourceGroupName,
            parsed.expressRouteGatewayName,
            gateway,
            callOptions(parsed)
          );
          if (parsed.operationUrl === undefined) {
            return result;
          }
          return { gateway: result, ...(await settle(client, parsed)) };
        }),
    },
    {
      name: "express_route_connections_list",
      description: "Lists the ExpressRoute connections of an ExpressRoute gateway.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections",
      operationId: "ExpressRouteConnections_List",
      inputSchema: gatewayScope,
      handler: (input) =>
        run(gatewayScope, input, async (parsed) =>
          client.listConnections(parsed.resourceGroupName, parsed.expressRouteGatewayName, callOptions(parsed))
        ),
    },
    {
      name: "express_route_connections_delete",
      description:
        "Deletes a connection to an ExpressRoute circuit. Polls the long-running operation when an operationUrl is supplied.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections/{connectionName}",
      operationId: "ExpressRouteConnections_Delete",
      inputSchema: connectionDeletion,
      handler: (input) =>
        run(connectionDeletion, input, async (parsed) => {
          await client.deleteConnection(
            parsed.resourceGroupName,
            parsed.expressRouteGatewayName,
            parsed.connectionName,
            callOptions(parsed)
          );
          return settle(client, parsed);
        }),
    },
    {
      name: "express_route_connections_get",
      description: "Gets the specified ExpressRoute connection.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections/{connectionName}",
      operationId: "ExpressRouteConnections_Get",
      inputSchema: connectionScope,
      handler: (input) =>
        run(connectionScope, input, async (parsed) =>
          client.getConnection(
            parsed.resourceGroupName,
            parsed.expressRouteGatewayName,
            parsed.connectionName,
            callOptions(parsed)
          )
        ),
    },
    {
      name: "express_route_connections_create_or_update",
      description:
        "Creates a connection between an ExpressRoute gateway and an ExpressRoute circuit, optionally polling the long-running operation.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections/{connectionName}",
      operationId: "ExpressRouteConnections_CreateOrUpdate",
      inputSchema: connectionMutation,
      handler: (input) =>
        run(connectionMutation, input, async (parsed) => {
          const connection: ExpressRouteConnection = parsed.body;
          const result = await client.createOrUpdateConnection(
            parsed.resourceGroupName,
            parsed.expressRouteGatewayName,
            parsed.connectionName,
            connection,
            callOptions(parsed)
          );
          if (parsed.operationUrl === undefined) {
            return result;
          }
          return { connection: result, ...(await settle(client, parsed)) };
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
