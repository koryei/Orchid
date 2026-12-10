import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ExpressRouteConnection,
  type ExpressRouteConnectionList,
  type ExpressRouteGateway,
  type ExpressRouteGatewayList,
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

/** Semantic MCP server exposing every operation of the ExpressRoute Gateway RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutegateway-2019-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const BY_SUBSCRIPTION = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteGateways";
const GATEWAYS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways";
const GATEWAY = `${GATEWAYS}/{expressRouteGatewayName}`;
const CONNECTIONS = `${GATEWAY}/expressRouteConnections`;
const CONNECTION = `${CONNECTIONS}/{connectionName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-04-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const expressRouteGatewayNameSchema = z.string().min(1).describe("The name of the ExpressRoute gateway");

const connectionNameSchema = z.string().min(1).describe("The name of the connection subresource");

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const gatewaySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRouteGatewayName: expressRouteGatewayNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const connectionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRouteGatewayName: expressRouteGatewayNameSchema,
    connectionName: connectionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const virtualHubIdSchema = z.object({ id: z.string().optional() });

const gatewayBodySchema = z.object({
  id: z.string().optional(),
  location: z.string().optional(),
  tags: z.record(z.string()).optional(),
  properties: z
    .object({
      virtualHub: virtualHubIdSchema,
      autoScaleConfiguration: z
        .object({ bounds: z.object({ min: z.number().optional(), max: z.number().optional() }).optional() })
        .optional(),
    })
    .optional(),
});

const connectionBodySchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1),
  properties: z
    .object({
      authorizationKey: z.string().optional(),
      expressRouteCircuitPeering: z.object({ id: z.string().optional() }).optional(),
      routingWeight: z.number().optional(),
    })
    .optional(),
});

const gatewayPutSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRouteGatewayName: expressRouteGatewayNameSchema,
    apiVersion: apiVersionSchema,
    body: gatewayBodySchema,
  })
  .strict();

const connectionPutSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expressRouteGatewayName: expressRouteGatewayNameSchema,
    connectionName: connectionNameSchema,
    apiVersion: apiVersionSchema,
    body: connectionBodySchema,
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
      name: "express_route_gateways_list_by_subscription",
      description: `Lists ExpressRoute gateways under a given subscription from GET ${BY_SUBSCRIPTION}.`,
      method: "GET",
      path: BY_SUBSCRIPTION,
      operationId: "ExpressRouteGateways_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ExpressRouteGatewayList> =>
          client.expressRouteGatewaysListBySubscription({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_gateways_list_by_resource_group",
      description: `Lists ExpressRoute gateways in a given resource group from GET ${GATEWAYS}.`,
      method: "GET",
      path: GATEWAYS,
      operationId: "ExpressRouteGateways_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<ExpressRouteGatewayList> =>
          client.expressRouteGatewaysListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_gateways_delete",
      description: `Deletes the specified ExpressRoute gateway in a resource group from DELETE ${GATEWAY}.`,
      method: "DELETE",
      path: GATEWAY,
      operationId: "ExpressRouteGateways_Delete",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<void> =>
          client.expressRouteGatewaysDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            expressRouteGatewayName: parsed.expressRouteGatewayName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_gateways_get",
      description: `Fetches the details of an ExpressRoute gateway in a resource group from GET ${GATEWAY}.`,
      method: "GET",
      path: GATEWAY,
      operationId: "ExpressRouteGateways_Get",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<ExpressRouteGateway> =>
          client.expressRouteGatewaysGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            expressRouteGatewayName: parsed.expressRouteGatewayName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_gateways_create_or_update",
      description: `Creates or updates an ExpressRoute gateway in a specified resource group from PUT ${GATEWAY}.`,
      method: "PUT",
      path: GATEWAY,
      operationId: "ExpressRouteGateways_CreateOrUpdate",
      inputSchema: gatewayPutSchema,
      handler: (input) =>
        run(gatewayPutSchema, input, async (parsed): Promise<ExpressRouteGateway> =>
          client.expressRouteGatewaysCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            expressRouteGatewayName: parsed.expressRouteGatewayName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "express_route_connections_list",
      description: `Lists ExpressRoute connections of a gateway from GET ${CONNECTIONS}.`,
      method: "GET",
      path: CONNECTIONS,
      operationId: "ExpressRouteConnections_List",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<ExpressRouteConnectionList> =>
          client.expressRouteConnectionsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            expressRouteGatewayName: parsed.expressRouteGatewayName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_connections_delete",
      description: `Deletes a connection to an ExpressRoute circuit from DELETE ${CONNECTION}.`,
      method: "DELETE",
      path: CONNECTION,
      operationId: "ExpressRouteConnections_Delete",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<void> =>
          client.expressRouteConnectionsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            expressRouteGatewayName: parsed.expressRouteGatewayName,
            connectionName: parsed.connectionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_connections_get",
      description: `Gets the specified ExpressRoute connection from GET ${CONNECTION}.`,
      method: "GET",
      path: CONNECTION,
      operationId: "ExpressRouteConnections_Get",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<ExpressRouteConnection> =>
          client.expressRouteConnectionsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            expressRouteGatewayName: parsed.expressRouteGatewayName,
            connectionName: parsed.connectionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_connections_create_or_update",
      description: `Creates a connection between an ExpressRoute gateway and an ExpressRoute circuit from PUT ${CONNECTION}.`,
      method: "PUT",
      path: CONNECTION,
      operationId: "ExpressRouteConnections_CreateOrUpdate",
      inputSchema: connectionPutSchema,
      handler: (input) =>
        run(connectionPutSchema, input, async (parsed): Promise<ExpressRouteConnection> =>
          client.expressRouteConnectionsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            expressRouteGatewayName: parsed.expressRouteGatewayName,
            connectionName: parsed.connectionName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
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
